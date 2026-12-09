// The sender-side check of a message against the code it describes, at one commit. No model call.
//
// It runs when the sender gives a repository (and a commit; HEAD when left out) and checks what a program can:
//   - every code name in backticks exists in the repository, and every file or `path:line` it names exists;
//   - every quoted literal appears in it (a person's quoted words are left alone);
//   - every constant `NAME=v` or `K NAME=v` has that value where NAME is set;
//   - every exit code `ex N` is set somewhere;
//   - every `chg` site is one the change forces an edit at, by the codebook's rule: X's own definition, a match or
//     table over X's members with no fallback arm, or one whose fallback raises an error. A site that X reaches through
//     a quiet fallback, a comparison with an else branch, or that only produces X's values, is reported, as is a site
//     the repository does not hold.
// It returns, besides the findings, where each name was found (`bindings`): that is for the sender, to check a line
// against the code. The message itself does not carry it; the receiver reads plain notation.

import { openRepo, wordRe, isCode, isTest } from "./repo.mjs";

// ---- parsing a chg line

const outside = (s) => s.replace(/`[^`\n]*`/g, (m) => "\u0001".repeat(m.length));

function splitTop(s, sep) {
  const out = [];
  let depth = 0, tick = false, cur = "";
  for (const ch of s) {
    if (ch === "`") tick = !tick;
    if (!tick) {
      if ("({[".includes(ch)) depth++;
      else if (")}]".includes(ch)) depth = Math.max(0, depth - 1);
    }
    if (!tick && depth === 0 && sep.includes(ch)) { out.push(cur); cur = ""; } else cur += ch;
  }
  out.push(cur);
  return out.map((x) => x.trim()).filter(Boolean);
}

const NOTE_WORDS = /\b(miss(ed|es)?|silent(ly)?|drops?|dropped|ignor\w*|falls?|default|only|bonus|unless|otherwise|aff)\b/i;

export function parseChg(line) {
  const m = line.match(/^\s*chg\b\s*(.*)$/);
  if (!m) return null;
  const body = m[1];
  const o = outside(body);
  const colon = o.indexOf(":");
  if (colon < 0) return { subject: body.trim(), subjectName: null, sites: [], notes: [], raw: line };
  const subjectText = body.slice(0, colon).trim();
  const tick = subjectText.match(/`([^`]+)`/);
  const subjectName = tick ? tick[1] : subjectText.replace(/^(new|a|an|add(ing)?|remov(e|ing)|change|changing|rename|renaming)\s+/i, "").replace(/\s+(arm|member|value|variant|case|kind|field)s?$/i, "").trim() || null;
  let rest = body.slice(colon + 1);
  let effect = null;
  const aff = outside(rest).search(/\saff\s/);
  if (aff >= 0) { effect = rest.slice(aff + 5).trim(); rest = rest.slice(0, aff); }
  const notes = [];
  // parenthesised remarks are notes: "(else=width, silent)", "(miss->silently dropped)"
  rest = rest.replace(/\(([^()`]*(?:`[^`]*`[^()`]*)*)\)/g, (mm, inner) => {
    if (/^\s*inf\s*$/.test(inner)) return mm;
    notes.push(inner.trim());
    return "";
  });
  const sites = [];
  for (const seg of splitTop(rest, ";")) {
    // a site's own `else->Y` is part of the site, not a note
    const so = outside(seg).replace(/\belse\s*->[^,;]*/g, "");
    if (/->|=(?!>)/.test(so) || NOTE_WORDS.test(so.replace(/\u0001+/g, ""))) { notes.push(seg); continue; }
    const elems = splitTop(seg, ",|").filter((e) => e !== "|");
    const parsed = [];
    for (const e of elems) {
      // file{a,b,c}: several sites in one file
      const group = e.match(/^`?([\w./-]+\.\w+)`?\s*\{([^}]*)\}$/);
      if (group) {
        for (const n of group[2].split(",")) parsed.push(site(n.trim(), group[1]));
        continue;
      }
      parsed.push(site(e, null));
    }
    // `a`,`b`@file: a trailing @file covers the elements before it that name no file
    for (let i = parsed.length - 1, file = null; i >= 0; i--) {
      if (parsed[i].file) file = parsed[i].file;
      else if (file && parsed[i].name) parsed[i].file = file, parsed[i].fileShared = true;
    }
    sites.push(...parsed);
  }
  return { subject: subjectText, subjectName, subjectIsCode: !!tick, sites, notes, effect, raw: line };
}

const FILE_EXT = /\.(rs|ts|tsx|js|mjs|cjs|py|go|ml|mli|ex|exs|gleam|nim|lua|c|h|cc|cpp|hpp|kt|kts|java|zig|rb|swift|qml|sh|sql|json|toml|ya?ml|md|txt)$/i;

function site(text, file) {
  const t = text.trim();
  const inferred = /\(inf\)|\binf\b/.test(t);
  const fallbackNoted = /\belse\s*->|\bfallback\b|\b_\s*->/.test(t);
  let s = t.replace(/\(inf\)/g, "").replace(/\belse\s*->.*$/, "").trim();
  let f = file;
  const at = s.match(/@`?([\w./-]+)`?\s*$/);
  if (at) { f = at[1]; s = s.slice(0, at.index).trim(); }
  const tick = s.match(/`([^`]+)`/);
  let name = tick ? tick[1] : null;
  let kind = "name";
  if (!name) {
    const fileFirst = s.match(/^([\w./-]+\.\w+)\s+(.*)$/);
    if (fileFirst) { f = f || fileFirst[1]; s = fileFirst[2]; }
    if (/^[\w./-]+$/.test(s) && FILE_EXT.test(s)) { f = f || s; kind = "file"; name = null; }
    else if (/^[A-Za-z_][\w.]*$/.test(s) && /[_.]|[a-z][A-Z]/.test(s)) name = s;
    else kind = /^[\w-]+$/.test(s) ? "word" : "plain";
  } else if (FILE_EXT.test(name) && /^[\w./-]+$/.test(name)) { f = f || name; name = null; kind = "file"; }
  if (name) name = name.replace(/\[[^\]]*\]$/, "").replace(/\(.*$/, "");
  return { text: t, name, file: f, kind, word: kind === "word" || kind === "plain" ? s : null, inferred, fallbackNoted };
}

// ---- how a site's code uses the members of X

const FALLBACK = /^\s*\|?\s*(?:_\w*|else|default|otherwise|true|\w+\s+when\s+true)\s*(?:if\b[^\n]*)?(?:=>|->|:(?!:)|$)|^\s*(?:else\b(?!\s*if)|default\s*:)|\b_\s*(?:=>|->)/;
const ERRORISH = /\b(raise|error|err|panic|unreachable|abort|throw|fail|exit|usage|invalid|unknown|unsupported|bad|die|assert|reject|Error|Err)\b/i;

function memberRe(forms) {
  const alts = [];
  for (const [m, fs] of forms) {
    for (const f of fs) alts.push(f.startsWith(":") || f.startsWith('"') ? f.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "(?![\\w])" : "(?<![\\w])" + f.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "(?![\\w])");
  }
  return alts.length ? new RegExp(alts.join("|")) : null;
}

// How a body uses the members: match arms or table entries, comparisons, or values it produces; and the first
// fallback arm after the arms. `fname` is the function's own name: a clause head of it that names a member is an arm
// (`defp settled(%{state: :repairing})`), and a clause head that names none is a fallback (`defp settled(s)`).
export function usage(body, members, fname = null) {
  const re = memberRe(members);
  const res = { arms: [], compares: [], produces: [], fallback: null };
  if (!re) return res;
  const ls = body.lines;
  const indent = (s) => s.match(/^\s*/)[0].replace(/\t/g, "    ").length;
  const head = fname ? new RegExp(`^\\s*(?:defp?|def|fun|fn|let|and|function|proc)\\s+${fname.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`) : null;
  for (let k = 0; k < ls.length; k++) {
    const s = ls[k].replace(/\/\/.*$|--.*$|#(?![{\[]).*$/, "");
    const mm = s.match(re);
    if (head && head.test(s)) {
      const at = { file: body.file, line: body.start + k + 1, text: ls[k].trim() };
      if (mm && mm.index < (s.search(/\)\s*(?:,\s*do:|do\b|->|=|:|\{|when\b)/) + 1 || s.length)) { res.arms.push({ ...at, indent: indent(ls[k]), k }); continue; }
      if (res.arms.length && !mm && !res.fallback) res.fallback = { ...at, errors: ERRORISH.test(s) };
      if (!mm) continue;
    }
    if (!mm) continue;
    const at = { file: body.file, line: body.start + k + 1, text: ls[k].trim() };
    const before = s.slice(0, mm.index), after = s.slice(mm.index + mm[0].length);
    // an arm and a fallback on one line: `match lang with Python -> scan_py | _ -> scan_c`
    const inline = after.match(/\|\s*_\w*\s*->|(?<![\w])_\s*=>|\belse\s*(?:=>|->)|\bdefault\s*:/);
    if (inline && !res.fallback) {
      res.arms.push({ ...at, indent: indent(ls[k]), k });
      const tail = after.slice(inline.index);
      res.fallback = { ...at, text: tail.trim().slice(0, 60), errors: ERRORISH.test(tail) };
      continue;
    }
    const isArm = /\bis\s*[\w.:]*$/.test(before) && /^[^\n]*?->/.test(after); // Kotlin `is X ->`
    if (!isArm && (/(?:==|!=|===|!==|\bis\b)\s*[\w.:]*$/.test(before) || /^\s*(?:==|!=|===|!==)/.test(after))) { res.compares.push(at); continue; }
    const armShape =
      /^\s*(?:\||case\b|when\b|of\b|\.|\[|\{|"|:|[A-Z])?[^=\n]*$/.test(before) && /^[^\n]*?(?:=>|->)/.test(after) && !/(?:=>|->)/.test(before)
      || /\b(case|when|of)\b/.test(before)
      || /^\s*[.:"[]?$/.test(before) && /^\s*["\]]?\s*(?:=>|->|:|=(?!=)|,\s*$|,\s*\.)/.test(after)
      || /^\s*\{\s*:?$/.test(before) && /^\s*,/.test(after);
    if (armShape) res.arms.push({ ...at, indent: indent(ls[k]), k });
    else res.produces.push(at);
  }
  if (res.arms.length && !res.fallback) {
    const armIndent = Math.min(...res.arms.map((a) => a.indent));
    const first = Math.min(...res.arms.map((a) => a.k));
    for (let k = first + 1; k < ls.length; k++) {
      const s = ls[k];
      if (s.trim() && indent(s) < armIndent && !/^\s*(\}|end\b|\)|else\b|default\b)/.test(s)) break;
      if (FALLBACK.test(s) && !re.test(s)) {
        const next = (ls[k] + " " + (ls[k + 1] || "")).replace(/\/\/.*$/, "");
        res.fallback = { file: body.file, line: body.start + k + 1, text: s.trim(), errors: ERRORISH.test(next) };
        break;
      }
    }
  }
  return res;
}

// ---- a chg line against the repository

// The type a chg line changes: its name as written, else (given in words, "change kind") the same words joined as
// a code name would be (`ChangeKind`, `change_kind`).
function subjectMembers(repo, subj) {
  const tries = [subj];
  const words = subj.split(/\s+/).filter(Boolean);
  if (words.length > 1) {
    tries.push(words.map((w) => w[0].toUpperCase() + w.slice(1)).join(""), words.join("_"), words[words.length - 1]);
  }
  for (const t of tries) {
    const m = repo.members(t);
    if (m.members.size) return m;
  }
  // "new kind" where the code has exactly one type whose name ends in Kind (`ChangeKind`)
  const last = words[words.length - 1];
  if (last && last.length >= 3) {
    const re = new RegExp(`(?<![\\w])([A-Z]\\w*${last[0].toUpperCase()}${last.slice(1)}|\\w+_${last})(?![\\w])`, "g");
    const names = new Set();
    for (const [f, t] of repo.files) if (isCode(f) && !isTest(f)) for (const m of t.matchAll(re)) names.add(m[1]);
    const typed = [...names].map((n) => repo.members(n)).filter((m) => m.members.size && m.defs.length);
    if (typed.length === 1) return typed[0];
  }
  return { defs: [], members: new Map() };
}

export function checkChg(repo, chg) {
  const out = [];
  const subj = chg.subjectName;
  const mem = subj ? subjectMembers(repo, subj) : { defs: [], members: new Map() };
  mem.subjectIsCode = chg.subjectIsCode;
  const code = [...repo.files.keys()].filter((f) => isCode(f) && !isTest(f));
  const where = (h) => `${h.file}:${h.line ?? h.i + 1}`;
  for (const s of chg.sites) {
    const f = (rule, says, fix, at = null) => out.push({ rule, site: s.text, says, fix, at });
    if (s.inferred) continue;
    const files = s.file ? code.filter((x) => repo.resolve(s.file).includes(x)) : code;
    if (s.kind === "plain" || s.kind === "word") {
      const asFile = s.word && /^[\w-]+$/.test(s.word) ? repo.resolve(s.word).filter(isCode) : [];
      if (!asFile.length && !s.file) {
        f("chg-site-not-code", `"${s.text}" names no code: a reader cannot find it, and the check cannot read it`,
          "name the site in backticks with `@file`, or mark it `(inf)`");
        continue;
      }
      // a site given by file (and maybe a word such as `match`): the file must use X's members
      const fs = asFile.length ? asFile : files;
      if (!fs.length) { f("chg-site-unknown", `no file ${s.file} at this commit`, "give the file the site is in"); continue; }
      if (mem.defs.some((d) => fs.includes(d.file))) continue;
      const u = fs.map((x) => usage({ file: x, start: 0, lines: repo.lines(x) }, mem.members));
      judge(u.reduce((a, b) => ({ arms: a.arms.concat(b.arms), compares: a.compares.concat(b.compares), produces: a.produces.concat(b.produces), fallback: a.fallback || b.fallback }), { arms: [], compares: [], produces: [], fallback: null }), s, f, where, mem, subj);
      continue;
    }
    if (s.kind === "file") {
      const fs = repo.resolve(s.file);
      if (!fs.length) { f("chg-site-unknown", `no file ${s.file} at this commit`, "give the path from the repository root"); continue; }
      if (mem.defs.some((d) => fs.includes(d.file))) continue;
      if (mem.members.size) {
        const u = fs.map((x) => usage({ file: x, start: 0, lines: repo.lines(x) }, mem.members));
        judge(u.reduce((a, b) => ({ arms: a.arms.concat(b.arms), compares: a.compares.concat(b.compares), produces: a.produces.concat(b.produces), fallback: a.fallback || b.fallback }), { arms: [], compares: [], produces: [], fallback: null }), s, f, where, mem, subj);
      }
      continue;
    }
    // a code name: its definition, then how its body uses X
    // the type's own definition is always an edit; only when the type was found, so a field named like the changed
    // thing (`kind[16]` for "new kind") is not taken for it
    if (subj && mem.defs.length && (s.name === subj || s.name.split(/[.:]/).pop() === subj.split(/[.:]/).pop())) continue;
    let defs = repo.definitions(s.name, { files });
    if (!defs.length && s.file) defs = repo.definitions(s.name, { files: code });
    if (!defs.length) {
      const uses = repo.grep(s.name.split(/[.:#]/).pop(), { files: files.length ? files : code });
      if (!uses.length) {
        f("chg-site-unknown", `\`${s.name}\` is not in the repository${s.file ? ` (looked in ${s.file})` : ""}`, "name a site that exists, or mark it `(inf)`");
        continue;
      }
      // used but not defined as a function or type here (a field, a variable): judge its lines
      judge(usage({ file: uses[0].file, start: uses[0].i, lines: [uses[0].text] }, mem.members), s, f, where, mem, subj, uses);
      continue;
    }
    if (mem.defs.some((d) => defs.some((x) => x.file === d.file && x.i === d.i))) continue;
    // Several definitions of the name: judge the one nearest the type (its file, then its folder), among those that
    // name the type's members at all.
    const near = (d) => (mem.defs.some((t) => t.file === d.file) ? 0 : mem.defs.some((t) => t.file.replace(/[^/]*$/, "") === d.file.replace(/[^/]*$/, "")) ? 1 : 2);
    const sorted = defs.slice().sort((a, b) => near(a) - near(b) || a.file.localeCompare(b.file) || a.i - b.i);
    // consecutive clauses of one function (Elixir, Erlang, Haskell style) are read as one body
    const groups = [];
    for (const d of sorted) {
      const g = groups.find((x) => x.file === d.file && d.i - x.endDef <= 30 && d.i >= x.start);
      if (g) { g.endDef = d.i; } else groups.push({ file: d.file, start: d.i, endDef: d.i });
    }
    const bodies = groups.slice(0, 6).map((g) => {
      const last = repo.body(g.file, g.endDef);
      return { file: g.file, start: g.start, end: last.end, lines: repo.lines(g.file).slice(g.start, last.end + 1) };
    });
    const fname = s.name.split(/[.:#]/).pop();
    const u = bodies.map((b) => usage(b, mem.members, fname));
    const named = u.filter((x) => x.arms.length || x.compares.length || x.produces.length);
    const best = named[0] || u[0];
    judge(best, s, f, where, mem, subj, null, bodies[0]);
  }
  return out;
}

function judge(u, s, f, where, mem, subj, uses = null, body = null) {
  const label = s.name ? `\`${s.name}\`` : s.text;
  // What a program cannot settle is returned as unchecked, not as a finding.
  const unchecked = (why) => f("unchecked", why, "read the site and confirm the edit is forced, or mark it `(inf)`");
  if (!mem.members.size) {
    unchecked(`${subj ? `\`${subj}\`` : "the changed thing"} has no type or enum with members here, so the check cannot tell whether ${label} is forced to change`);
    return;
  }
  if (u.arms.length && !u.fallback) return;
  if (u.arms.length && u.fallback?.errors) return;
  if (u.arms.length && u.fallback) {
    if (s.fallbackNoted) return;
    f("chg-site-fallback", `${label} matches ${subj}'s members (${where(u.arms[0])}) but a fallback arm takes any other (${where(u.fallback)}: \`${u.fallback.text}\`), so a new member needs no edit there`,
      `drop the site, or write it as \`${s.name || "site"}@file else->\` and what a new member gets`, where(u.fallback));
    return;
  }
  if (u.compares.length) {
    if (s.fallbackNoted) return;
    f("chg-site-compare", `${label} only compares with ${subj}'s members (${where(u.compares[0])}: \`${u.compares[0].text}\`); a new member takes the other branch without an edit`,
      `drop the site, or write it as \`${s.name || "site"}@file else->\` and what a new member gets`, where(u.compares[0]));
    return;
  }
  if (u.produces.length) {
    unchecked(`${label} names ${subj}'s members (${where(u.produces[0])}) without matching on them: it changes if it must produce or list the new member, which a program cannot tell`);
    return;
  }
  if (!mem.subjectIsCode) {
    unchecked(`${label} never names the members found for "${subj}" (${[...mem.members.keys()].slice(0, 6).join(", ")}); with the changed thing given in words, the check cannot tell which type is meant`);
    return;
  }
  f("chg-site-unrelated", `${label} never names \`${subj}\` or its members (${[...mem.members.keys()].slice(0, 6).join(", ")})${body ? ` in ${body.file}:${body.start + 1}-${body.end + 1}` : ""}`,
    "drop the site, or mark it `(inf)` with the reason");
}


// ---- the other checks a program can make

// Words of the codebook's own symbols, which a writer may put inside backticks (`sort area desc,tie index`).
const CODEBOOK_WORDS = new Set("sort asc desc tie stable within app grp end ins ord keep bytes split cap over per esc inj built cfg dflt bad fail drop chg aff ex inf unk".split(" "));
const STOPTYPES = new Set(["N", "S", "B", "T", "R", "K", "V", "E", "x", "y", "i", "j", "n", "ok", "err", "fn"]);
const PLACEHOLDER = /\.\.\.|…|<[^>]*>|\{[A-Za-z_][^}]*\}|%[sdvqf]|\$\w+|`[^`]*`|\b[A-Z]\b|\b(?:msg|reason|path|file|line|name|dir|repo|SLUG|ID|id|N)\b/;

const normNum = (v) => v.replace(/_/g, "").replace(/,(?=\d{3}\b)/g, "");

// A number on one of `ls`'s lines, as written or as a product (`10 * 1000`).
function numberIn(s, num) {
  const t = normNum(s);
  if (new RegExp(`(?<![\\w.])${num.replace(".", "\\.")}(?![\\d])`).test(t)) return true;
  for (const p of t.matchAll(/(\d+(?:\.\d+)?)\s*\*\s*(\d+(?:\.\d+)?)(?:\s*\*\s*(\d+(?:\.\d+)?))?/g)) {
    if (Number(p[1]) * Number(p[2]) * (p[3] ? Number(p[3]) : 1) === Number(num)) return true;
  }
  return false;
}

// Where the value of `name` is set: the lines holding name, and the three after each.
function valueNear(repo, name, value) {
  const bare = name.split(/[.:]/).pop();
  const v = normNum(String(value).replace(/^["'`]|["'`.,;:]+$/g, ""));
  const num = v.match(/^-?\d+(?:\.\d+)?/)?.[0];
  const vre = num ? null : wordRe(v);
  const hits = repo.grep(bare);
  for (const h of hits) {
    const ls = repo.lines(h.file);
    for (let k = h.i; k <= Math.min(ls.length - 1, h.i + 3); k++) {
      if (num ? numberIn(ls[k], num) : vre.test(ls[k])) return { file: h.file, line: k + 1 };
      if (k > h.i && /^\s*$/.test(ls[k])) break;
    }
  }
  return hits.length ? false : null;
}

// The code a name stands for: the bodies of its definitions (80 lines at most), else the lines around its uses.
function scopeOf(repo, name) {
  const bare = name.split(/[.:#]/).pop();
  const defs = repo.definitions(bare).filter((d) => isCode(d.file)).slice(0, 4);
  if (defs.length) return defs.map((d) => repo.body(d.file, d.i, 80).lines.join("\n"));
  return repo.grep(bare).filter((h) => isCode(h.file)).slice(0, 12).map((h) => repo.lines(h.file).slice(Math.max(0, h.i - 3), h.i + 4).join("\n"));
}

function isPersonQuote(line, idx) {
  const before = line.slice(Math.max(0, idx - 40), idx);
  return /\d{1,2}:\d{2}\s*:?\s*$|\b(operator|said|says|wrote|asks?|asked|quote|user)\b[^"]*:?\s*$/i.test(before);
}

// The words of a quoted text found together, on one line or two adjacent ones, in a code file.
function wordsTogether(repo, s) {
  const words = [...new Set((s.match(/[A-Za-z]{3,}/g) || []).map((w) => w.toLowerCase()))];
  if (words.length < 2) return false;
  for (const [f] of repo.files) {
    if (!isCode(f)) continue;
    const ls = repo.lines(f);
    for (let i = 0; i < ls.length; i++) {
      const pair = (ls[i] + " " + (ls[i + 1] || "")).toLowerCase();
      if (words.filter((w) => pair.includes(w)).length >= Math.ceil(words.length * 0.6)) return true;
    }
  }
  return false;
}

// A code-like word outside backticks: snake_case, camelCase, PascalCase with an inner capital, SCREAMING_CASE.
const BARE_NAME = /(?<![\w`.$-])(?:[a-z][a-z0-9]*_[a-z0-9_]+|[a-z]+[A-Z][A-Za-z0-9]*|[A-Z][a-z0-9]+[A-Z][A-Za-z0-9]*|[A-Z][A-Z0-9]*_[A-Z0-9_]+)(?![\w`])/g;

// A whole message against a repository. `repo` is a Repo from openRepo, or {repo, commit, path} to open one.
export function verify(message, repoOrSpec) {
  const repo = repoOrSpec?.files instanceof Map ? repoOrSpec : openRepo(repoOrSpec);
  const text = String(message ?? "");
  const findings = [];
  const unchecked = [];
  const bindings = new Map();
  const counts = { names: 0, literals: 0, constants: 0, exits: 0, locations: 0, numbers: 0, chg_sites: 0 };
  const add = (rule, line, t, says, fix, at = null) => findings.push({ rule, line, text: t, says, fix, ...(at ? { at } : {}) });
  const bind = (name) => {
    if (bindings.has(name)) return bindings.get(name);
    const bare = name.split(/[.:#]/).pop();
    const defs = repo.definitions(bare), uses = repo.grep(bare);
    const d = defs.find((x) => isCode(x.file)) || uses.find((x) => isCode(x.file)) || defs[0] || uses[0] || null;
    const where = d ? `${d.file}:${d.i + 1}` : null;
    bindings.set(name, where);
    return where;
  };
  const scopes = new Map();
  const scope = (name) => { if (!scopes.has(name)) scopes.set(name, scopeOf(repo, name)); return scopes.get(name); };
  const lines = text.split("\n");
  lines.forEach((raw, li) => {
    const n = li + 1;
    if (!raw.trim() || /^\s*[a-z]+ re:/.test(raw) && li === 0) return;
    // chg lines
    const chg = parseChg(raw);
    if (chg) {
      counts.chg_sites += chg.sites.length;
      for (const x of checkChg(repo, chg)) {
        if (x.rule === "unchecked") unchecked.push({ line: n, text: x.site, says: x.says });
        else add(x.rule, n, x.site, x.says, x.fix, x.at);
      }
    }
    // locations: @file, @path:line, path:line
    for (const m of raw.matchAll(/(?:^|[\s(,;`])@?((?:[\w.-]+\/)*[\w.-]+\.[A-Za-z]{1,6})(?::(\d+)(?:-(\d+))?)?(?![\w/])/g)) {
      const [, p, a, b] = m;
      if (!FILE_EXT.test(p) || /^\d/.test(p)) continue;
      counts.locations++;
      const hits = repo.resolve(p);
      if (!hits.length) {
        if (repo.hasText(p.replace(/^.*\//, ""))) continue; // a file the program reads or writes at run time
        add("no-such-file", n, p, `no file ${p} in the repository`, "give the path as the repository has it");
        continue;
      }
      if (a) {
        const len = repo.lines(hits[0]).length;
        if (Number(a) > len || (b && (Number(b) > len || Number(b) < Number(a)))) add("no-such-line", n, m[0].trim(), `${hits[0]} has ${len} lines`, "give a line the file has");
      }
    }
    // name@file: the name is in that file
    if (!chg) {
      for (const m of raw.matchAll(/`([A-Za-z_][\w.:#]*)`@`?((?:[\w.-]+\/)*[\w.-]+\.[A-Za-z]{1,6})\b/g)) {
        const [, name, file] = m;
        const fs = repo.resolve(file);
        if (!fs.length) continue;
        const bare = name.split(/[.:#]/).pop();
        if (!fs.some((f) => wordRe(bare).test(repo.files.get(f)))) {
          const elsewhere = repo.definitions(bare)[0] || repo.grep(bare)[0];
          add("not-in-file", n, `${name}@${file}`, `\`${name}\` is not in ${fs[0]}${elsewhere ? `; it is in ${elsewhere.file}:${elsewhere.i + 1}` : ""}`, "give the file the name is in");
        }
      }
    }
    // backtick spans (on a chg line, its sites and type were checked above)
    const chgNames = new Set(chg ? [chg.subjectName, ...chg.sites.map((x) => x.name)].filter(Boolean) : []);
    for (const m of raw.matchAll(/`([^`\n]+)`/g)) {
      let s = m[1].trim();
      if (s.length < 2 || /^[_*.\-]+$/.test(s)) continue;
      if (chgNames.has(s) || chgNames.has(s.replace(/\[[^\]]*\]$/, "").replace(/\(.*$/, ""))) continue;
      if (/^[\w./-]+\.[A-Za-z]{1,6}$/.test(s) && FILE_EXT.test(s) || /^~?\/[\w./-]+$/.test(s)) continue; // a path: checked above
      // the codebook's starts-with, ends-with and contains: `^"x"`, `$"x"`, `~"x"`
      if (/^split\{/.test(s)) continue; // the codebook's tokenizer form `split{chars} keep C`
      const op = s.match(/^[\^$~]"(.*)"$/);
      if (op) s = op[1];
      if (/^[a-z-]+:$/.test(s) || s.split(/[\s,]+/).every((w) => CODEBOOK_WORDS.has(w) || !/[A-Za-z]/.test(w) || STOPTYPES.has(w))) {
        if (!op && !/[A-Za-z]/.test(s) && !repo.hasText(s) && !/\bN\b|#N|\bX\b/.test(s)) {
          const alts = s.split("|").filter(Boolean);
          if (alts.length && alts.every((x) => !repo.hasText(x))) add("not-in-repo", n, s, `\`${s}\` does not appear in the repository`, "copy it as the code has it");
        }
        continue;
      }
      counts.names++;
      if (op) { if (!repo.hasText(s) && !PLACEHOLDER.test(s)) add("literal-not-found", n, `"${s}"`, `"${s}" is not in the repository word for word`, "quote the code's text exactly"); continue; }
      const isName = /^[A-Za-z_$][\w$]*(?:(?:\.|::|#|\/)[\w$]+)*[?!]?$/.test(s);
      if (isName) {
        const parts = s.split(/\.|::|#|\//).map((p) => p.replace(/[?!]$/, "")).filter((p) => p.length >= 2 && !/^\d+$/.test(p));
        const missing = parts.filter((p) => !repo.has(p));
        if (missing.length && !repo.hasText(s)) add("unknown-name", n, s, `\`${s}\` is not in the repository${parts.length > 1 ? ` (${missing.join(", ")} not found)` : ""}`, "copy the name as the code has it, or say what it stands for in words");
        else bind(s);
        continue;
      }
      if (/^--?[a-z][\w-]*(?:[ =].*)?$/.test(s)) { // a flag
        const flag = s.match(/^--?[a-z][\w-]*/)[0];
        if (!repo.hasText(flag)) add("unknown-name", n, s, `flag ${flag} is not in the repository`, "copy the flag as the code has it");
        continue;
      }
      if (repo.hasText(s)) continue;
      const idents = [...s.matchAll(/[A-Za-z_][\w]*[?!]?/g)].map((x) => x[0].replace(/[?!]$/, ""))
        .filter((x) => x.length >= 3 && !STOPTYPES.has(x) && !CODEBOOK_WORDS.has(x));
      if (!idents.length) {
        const alts = s.split("|").filter(Boolean);
        if (!PLACEHOLDER.test(s) && alts.every((x) => !repo.hasText(x.trim()))) add("not-in-repo", n, s, `\`${s}\` does not appear in the repository`, "copy it as the code has it");
        continue;
      }
      // a call or signature `f(a,b=v)->R`: f exists, and where f is defined its parameters are named
      const call = s.match(/^([A-Za-z_][\w.:]*)\(([^)]*)\)/);
      if (call) {
        const fname = call[1].split(/[.:]/).pop();
        if (!repo.has(fname)) { add("unknown-name", n, s, `\`${call[1]}\` is not in the repository`, "copy the name as the code has it"); continue; }
        const defs = repo.definitions(fname).filter((d) => isCode(d.file));
        const params = call[2].split(",").map((p) => p.split(/[=:]/)[0].trim().replace(/^[*&.]+/, "")).filter((p) => /^[A-Za-z_]\w*$/.test(p) && p.length >= 2 && !STOPTYPES.has(p) && !CODEBOOK_WORDS.has(p));
        if (defs.length && params.length) {
          const heads = defs.map((d) => repo.lines(d.file).slice(d.i, d.i + 4).join("\n"));
          const missing = params.filter((p) => !heads.some((h) => wordRe(p).test(h)));
          if (missing.length) add("signature-mismatch", n, s, `\`${fname}\` is defined at ${defs[0].file}:${defs[0].i + 1} without ${missing.map((x) => `\`${x}\``).join(", ")}`, "give the parameters as the code names them, or leave them out", `${defs[0].file}:${defs[0].i + 1}`);
          else bind(fname);
        }
        continue;
      }
      // an expression written for the reader: every name in it must exist
      const missing = [...new Set(idents)].filter((x) => !repo.has(x));
      if (missing.length) add("unknown-name", n, s, `in \`${s}\`, ${missing.map((x) => `\`${x}\``).join(", ")} ${missing.length > 1 ? "are" : "is"} not in the repository`, "copy names as the code has them");
    }
    // quoted literals
    for (const m of raw.matchAll(/(?<![\^$~])"([^"\n]{2,})"/g)) {
      const s = m[1];
      if (isPersonQuote(raw, m.index)) continue;
      if (/^`.*`$/.test(s) || /^\s|\s$/.test(s) || /[.;]\s/.test(s) || s.length > 60 || !/[A-Za-z0-9]/.test(s)) continue; // quote marks paired across a sentence
      counts.literals++;
      const plain = s.replace(/`/g, "");
      if (repo.hasText(s) || repo.hasText(plain)) continue;
      const parts = s.split(PLACEHOLDER).map((x) => x.trim()).filter((x) => x.length >= 3);
      if (parts.length && parts.every((p) => repo.hasText(p))) continue;
      if (!parts.length && PLACEHOLDER.test(s)) continue; // a shape made of placeholders: "file:line: msg"
      if (wordsTogether(repo, plain)) continue;
      add("literal-not-found", n, `"${s}"`, `"${s}" is not in the repository word for word`, "quote the code's text exactly; if these are a person's words, put who and when before the quote");
    }
    // constants: K NAME=v, `NAME`=v, NAME=v, where NAME is a code name and v a literal value
    const masked = raw.replace(/"[^"\n]*"/g, (q) => " ".repeat(q.length));
    const constSpans = [];
    for (const m of masked.matchAll(/(?<![\w.`])(?:K\s+)?`?([A-Za-z_][\w.]*[\w])`?\s*(?<![!<>=])=(?![=>])\s*`?(-?[\w.]+)/g)) {
      const [, name] = m;
      const value = m[2].replace(/[.,;:]+$/, "");
      if (!/[_A-Z]|\./.test(name) && !/`/.test(m[0])) continue; // `x=y` in plain words is a definition, not a constant
      if (/^(ex|why|alt|rec|dflt|ab)$/.test(name)) continue;
      if (!/^-?\d/.test(value) && !/^(true|false|nil|null|none)$/i.test(value) && !/^[A-Z][A-Z0-9_]+$/.test(value)) continue; // a value, not a relation
      constSpans.push([m.index, m.index + m[0].length]);
      counts.constants++;
      const r = valueNear(repo, name, value);
      if (r === null) { if (!repo.has(name.split(".").pop())) add("unknown-name", n, name, `\`${name}\` is not in the repository`, "copy the name as the code has it"); }
      else if (r === false) {
        const d = bind(name);
        add("value-mismatch", n, `${name}=${value}`, `${value} is not where \`${name}\` is set${d ? ` (${d})` : ""}`, "give the value the code sets, or mark it `(inf)`", d);
      }
    }
    // exit codes: `ex N` and "exit code N", "exits N"
    for (const m of masked.matchAll(/\b(?:ex|exit code|exit status|exits(?: with)?)\s+(-?\d+(?:\s*,\s*-?\d+)*)/gi)) {
      for (const code of m[1].split(/\s*,\s*/)) {
        counts.exits++;
        const re = new RegExp(`(?<![\\w.-])${code}(?![\\w.])`);
        const ctx = /exit|return|code|halt|quit|status|die|abort/i;
        let ok = false;
        for (const f of repo.files.keys()) {
          if (!isCode(f)) continue;
          for (const l of repo.lines(f)) if (ctx.test(l) && re.test(l)) { ok = true; break; }
          if (ok) break;
        }
        if (!ok) add("exit-not-found", n, `ex ${code}`, `no code line sets exit code ${code}`, "give the exit code the code sets");
      }
    }
    // what a function returns: in "`f` returns N" (or `f`->N), N is in f's own body. A number beside a name in any
    // other relation is not checked: on the fixtures most such numbers came from a constant set elsewhere in the
    // file, and a check bound to the line's names was wrong far more often than right.
    if (!chg) {
      for (const m of masked.matchAll(/(?:`([A-Za-z_][\w.:#]*)`|(?<![\w`])([a-z][a-z0-9]*_[a-z0-9_]+|[a-z]+[A-Z]\w*))(?:\(\))?\s*(?:returns?|->)\s*(-?\d+(?:\.\d+)?)(?![\w.])/g)) {
        const name = m[1] || m[2], num = m[3];
        if (!repo.has(name.split(/[.:#]/).pop())) continue;
        const defs = repo.definitions(name.split(/[.:#]/).pop()).filter((d) => isCode(d.file));
        if (!defs.length) continue;
        counts.numbers++;
        const found = defs.some((d) => repo.body(d.file, d.i, 200).lines.some((l) => numberIn(l, num)));
        if (!found) add("return-not-found", n, `${name} returns ${num}`, `\`${name}\` (${defs[0].file}:${defs[0].i + 1}) has no ${num} in its body`, "give the value the code returns, or mark it `(inf)`", `${defs[0].file}:${defs[0].i + 1}`);
      }
    }
  });
  return {
    repo: repo.repo, commit: repo.commit, path: repo.path || null, files: repo.files.size,
    checked: counts, findings, unchecked,
    bindings: Object.fromEntries([...bindings].filter(([, v]) => v)),
    note: "A program checks names, values, places and chg sites, not what a line says the code does; a finding names the line it relied on, so read it there. `bindings` are for you: the message stays plain notation.",
  };
}
