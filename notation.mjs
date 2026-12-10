// The notation kit's client: the session notation's codebook, a check of a message against the
// codebook's readability rules, a translation into plain English, and a round trip that translates a
// message with nothing but the codebook and compares the result with what the sender meant.
//
// The codebook is read from this kit's handover-notation skill (one source of truth: ~/.claude/skills links to it),
// at each call.
// Translation and comparison run headless `claude -p` on sonnet with no tools, no hooks and no MCP.

import { readFileSync, existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { homedir } from "node:os";
import { join } from "node:path";
import { parseChg, verify } from "./verify.mjs";
import { dropped } from "./dropped.mjs";

export { verify, dropped, parseChg };

const home = (p) => (p?.startsWith("~/") ? join(homedir(), p.slice(2)) : p);

// ---- prompts: a translator that gets only the codebook and the message, and a comparison that lists the
// sender's claims itself.

const TRANSLATE = readFileSync(new URL("./prompts/translate.txt", import.meta.url), "utf8");

const COMPARE = readFileSync(new URL("./prompts/compare.txt", import.meta.url), "utf8");

// ---- the readability rules a script can check

const CODE_EXT = "rs|ts|tsx|js|mjs|py|go|ml|mli|ex|exs|gleam|nim|lua|c|h|cpp|kt|zig|rb|json|toml|yaml|yml|md|sh|zsh|sql|svelte|qml";
const RE = {
  snake: /\b[a-z][a-z0-9]*_[a-z0-9_]+\b/g,
  camel: /\b[a-z]+[A-Z][A-Za-z0-9]*\b/g,
  pascalMix: /\b[A-Z][a-z0-9]+[A-Z][A-Za-z0-9]*\b/g,
  screaming: /\b[A-Z][A-Z0-9]*_[A-Z0-9_]+\b/g,
  file: new RegExp(`\\b[\\w.-]+\\.(?:${CODE_EXT})\\b`, "g"),
  flag: /(?<![\w-])--?[a-z][a-z0-9-]*\b/g,
  call: /\b[a-z_][A-Za-z0-9_]*\.[a-z_][A-Za-z0-9_]*\(/g,
};

// Mask backtick spans and double-quoted literals so only the plain-English parts are searched.
function outsideCode(text) {
  return text.replace(/`[^`\n]*`/g, (m) => " ".repeat(m.length)).replace(/"[^"\n]*"/g, (m) => " ".repeat(m.length));
}

function lineCol(text, index) {
  const before = text.slice(0, index);
  const line = before.split("\n").length;
  return { line, col: index - before.lastIndexOf("\n") };
}

function excerpt(text, index, len, pad = 30) {
  return text.slice(Math.max(0, index - pad), index + len + pad).replace(/\n/g, " ");
}

export function lint(message, { budget = null, charsPerToken = 2.1 } = {}) {
  const text = String(message ?? "");
  const masked = outsideCode(text);
  const findings = [];
  const add = (rule, index, len, says, fix) =>
    findings.push({ rule, ...lineCol(text, index), text: text.slice(index, index + len), context: excerpt(text, index, len), says, fix });

  // 1. code names outside backticks
  const seen = new Set();
  for (const [kind, re] of Object.entries(RE)) {
    for (const m of masked.matchAll(re)) {
      const key = `${m.index}:${m[0]}`;
      if (seen.has(key)) continue;
      if (kind === "file" && /@[\w./-]*$/.test(masked.slice(Math.max(0, m.index - 80), m.index))) continue; // `f@file`: the codebook's place form
      seen.add(key);
      add("bare-code-name", m.index, m[0].length,
        `\`${m[0]}\` looks like a code name (${kind}) outside backticks, so a reader may take it as plain English`,
        `write \`${m[0]}\``);
    }
  }

  // 2. `>` only compares (codebook v21). One comparison `a>b` passes; a chain `a>b>c` cannot be one, so it stands for
  // an order, a sequence or a precedence, which have their own forms.
  for (const seg of masked.matchAll(/[^;,\n]+/g)) {
    const gts = [...seg[0].matchAll(/(?<![-=<>])>(?![=>])/g)];
    if (gts.length < 2) continue;
    for (const m of gts) {
      add("gt-meaning", seg.index + m.index, 1,
        "`>` only compares; a chain `a>b>c` is not a comparison",
        "for options tried in order where the first that applies decides write `first:a,b,c`; if the steps all run, `a, then b`; for an output order `order: a,b,c`; for a choice `X over Y` with the reason");
    }
  }

  // 3. an arrow chain whose step carries a condition
  for (const m of masked.matchAll(/[^;\n]*(?:→|->)[^;\n]*/g)) {
    const seg = m[0];
    // "only" alone means "just" (`6 parts only->T4 passes`); "only if" and "only when" are conditions.
    const cond = seg.match(/\b(if|when|unless|except|whenever)\b|\?(?!\?)/);
    if (cond && /(?:→|->)/.test(seg)) {
      add("arrow-condition", m.index, seg.length,
        "an arrow chain holds a condition; arrows must mean each step always follows the one before",
        "write the conditional step as `C?A` and keep arrows for steps that always happen");
    }
  }

  // 4. `=` used for "is a kind of", "matches" or "counts against"
  for (const m of masked.matchAll(/=\s*(?:a|an|kind of|type of|any|matches|like|counts?)\b/g)) {
    add("equals-meaning", m.index, m[0].length,
      "`=` may only give a value or a definition, not \"is a kind of\", \"matches\" or \"counts against\"",
      "say the relation in words");
  }

  // 5. `|` under all/any/every without parentheses
  for (const m of masked.matchAll(/\b(all|any|every|each)\s+[^\s()|;,]+\|[^\s;,]+/g)) {
    add("scope-of-or", m.index, m[0].length,
      "an alternative under all/any/every without parentheses leaves its scope unclear",
      `put parentheses round the alternatives: \`${m[1]} (a|b)\``);
  }

  // 6. chg lines: what the sender must have seen (codebook v20). Each site is a code name with `@file`, read there;
  // a site not read is marked `(inf)`; the changed type is named in backticks.
  text.split("\n").forEach((raw, li) => {
    const c = parseChg(raw);
    if (!c) return;
    const at = (t) => { const i = raw.indexOf(t); return text.split("\n").slice(0, li).join("\n").length + (li ? 1 : 0) + Math.max(0, i); };
    if (!c.subjectIsCode && c.sites.some((s) => !s.inferred)) {
      add("chg-subject-not-code", at(c.subject), c.subject.length,
        `the changed thing "${c.subject}" is not a code name, so neither a reader nor the check can find its members`,
        "name the type in backticks: chg new `Kind` member: ...");
    }
    for (const s of c.sites) {
      if (s.inferred) continue;
      if (s.kind === "plain" || s.kind === "word") {
        add("chg-site-not-code", at(s.text), s.text.length,
          `chg site "${s.text}" names no code: a reader cannot find it`,
          "name the site in backticks with `@file` after reading it there, or mark it `(inf)`");
      } else if (s.kind === "name" && !s.file) {
        add("chg-site-unplaced", at(s.text), s.text.length,
          `chg site ${s.text} gives no file: a site is written after reading it, and says where`,
          `write ${s.text}@file, or mark it ${s.text}(inf) if it was not read`);
      }
    }
  });

  findings.sort((a, b) => a.line - b.line || a.col - b.col);
  const chars = text.length;
  const estTokens = Math.ceil(chars / charsPerToken);
  return {
    chars,
    estimated_tokens: estTokens,
    budget,
    over_budget: budget ? estTokens > budget : null,
    findings,
    note: "A script finds only what a pattern can: a bare one-word code name such as `emit`, a dropped condition or a symbol the codebook does not define needs roundtrip(), which translates the message with the codebook alone and compares the result with what you meant. Give `repo` to check names, values and chg sites against the code, and `source` to list requirements a rewrite dropped.",
  };
}

export function make({ settings = {}, push = () => {} } = {}) {
  const codebookPath = () =>
    home(settings.NOTATION_CODEBOOK) || new URL("./skill/handover-notation/references/codebook.md", import.meta.url).pathname;
  const model = () => settings.NOTATION_MODEL || "sonnet";

  function codebook() {
    const p = codebookPath();
    if (!existsSync(p)) throw new Error(`no codebook at ${p}: the kit's skill/handover-notation holds it, or set NOTATION_CODEBOOK`);
    return readFileSync(p, "utf8");
  }

  function claude(prompt, { timeout = 600_000 } = {}) {
    const env = Object.fromEntries(
      Object.entries(process.env).filter(([k]) => !/^(CLAUDE_CODE_|CLAUDECODE|CLAUDE_PID|CLAUDE_EFFORT)/.test(k)),
    );
    env.ANTHROPIC_CUSTOM_HEADERS = "x-mike-client: prompt-assistant";
    const args = ["-p", "--output-format", "json", "--model", model(), "--effort", "high",
      "--settings", JSON.stringify({ disableAllHooks: true }), "--strict-mcp-config", "--tools", ""];
    const t0 = Date.now();
    const p = spawnSync(settings.CLAUDE_BIN || "claude", args, { input: prompt, encoding: "utf8", env, timeout, maxBuffer: 64 << 20 });
    if (p.error) throw new Error(`claude did not run: ${p.error.message}`);
    let d;
    try { d = JSON.parse(p.stdout); } catch { throw new Error(`claude gave no JSON (exit ${p.status}): ${(p.stderr || p.stdout).slice(0, 400)}`); }
    if (d.is_error || typeof d.result !== "string") throw new Error(`claude failed: ${String(d.result).slice(0, 400)}`);
    return { text: d.result.trim(), session_id: d.session_id, cost_usd: d.total_cost_usd, ms: Date.now() - t0 };
  }

  function fill(tpl, vars) {
    return tpl.replace(/\$(\w+)/g, (m, k) => (k in vars ? vars[k] : m));
  }

  function translate(message) {
    push(`translating ${String(message).length} characters with the codebook alone`);
    const r = claude(fill(TRANSLATE, { codebook: codebook(), message }));
    const unreadable = [...r.text.matchAll(/\[unreadable:([^\]]*)\]/g)].map((m) => m[1].trim());
    return { translation: r.text, unreadable, session_id: r.session_id, cost_usd: r.cost_usd, ms: r.ms };
  }

  function roundtrip(message, meaning) {
    if (!meaning) throw new Error("roundtrip needs `meaning`: what the sender meant the message to state, in plain English");
    const t = translate(message);
    push("comparing the translation with what the sender meant");
    const r = claude(fill(COMPARE, { message, meaning, translation: t.translation }));
    const json = r.text.replace(/^```(?:json)?\s*|\s*```$/g, "");
    let verdict;
    try { verdict = JSON.parse(json); } catch { throw new Error(`the comparison gave no JSON: ${r.text.slice(0, 300)}`); }
    const claims = verdict.claims || [];
    const n = claims.length || 1;
    const same = claims.filter((c) => c.mark === "same").length;
    const partial = claims.filter((c) => c.mark === "partial").length;
    const wrong = claims.filter((c) => c.mark !== "same");
    const conflicts = (verdict.additions || []).filter((a) => a.conflicts);
    return {
      fidelity: Number(((same + partial / 2) / n).toFixed(2)),
      errors: claims.filter((c) => c.mark === "contradicted").length + conflicts.length,
      passes_bar: (same + partial / 2) / n >= 0.85 && claims.filter((c) => c.mark === "contradicted").length + conflicts.length <= 1,
      misread: wrong,
      conflicting_additions: conflicts,
      translation: t.translation,
      unreadable: t.unreadable,
      cost_usd: Number(((t.cost_usd || 0) + (r.cost_usd || 0)).toFixed(4)),
      ms: t.ms + r.ms,
    };
  }

  // Everything that applies: lint always; with `repo` the code check (sender side, at `commit`, HEAD when left out,
  // under `path`); with `source` (or `requirements`) the requirements the message dropped; with `meaning` the round
  // trip. The code and drop checks make no model call.
  function check(message, { meaning = null, budget = null, source = null, requirements = null, repo = null, commit = null, path = null } = {}) {
    const out = { lint: lint(message, { budget }), code: null, dropped: null, roundtrip: null };
    if (repo) {
      push(`checking names, values and chg sites against ${repo}${commit ? ` at ${commit}` : ""}`);
      out.code = verify(message, { repo: home(repo), commit: commit || "HEAD", path: path || "" });
    }
    if (source || requirements) out.dropped = dropped(source, message, { requirements });
    if (meaning) out.roundtrip = roundtrip(message, meaning);
    return out;
  }

  return {
    codebook, codebookPath, lint: (m, o) => lint(m, o), translate, roundtrip, check,
    verify: (m, o) => verify(m, { ...o, repo: home(o.repo) }),
    dropped: (source, rewrite, o) => dropped(source, rewrite, o),
  };
}
