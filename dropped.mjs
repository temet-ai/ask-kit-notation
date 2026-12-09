// Requirements a rewritten or relayed message dropped: no model call.
//
// A requirement is an item of the source (a goal, a need, a constraint, a step, a fact a brief hands on) or, when the
// caller has one, an entry of an explicit requirement list. Each requirement is reduced to its anchors: exact tokens a
// faithful rewrite has to carry unchanged (code names, paths, numbers, quoted text, flags, constants) and its content
// words. The rewrite is searched for each anchor, with the codebook's abbreviations accepted for the words they stand
// for. A requirement whose anchors the rewrite does not carry is reported, with the anchors that went.
//
// The check sees words, not meaning: a requirement restated in other words can be reported though it was kept, and a
// requirement whose words survive with a changed meaning is not reported. The round trip covers meaning.

// Words that carry no requirement on their own.
const STOP = new Set(`a an the and or but nor of to in on at by for from with without into onto over under as is are was
were be been being it its this that these those there here which who whom whose what when where how why than then so
such not no never do does did done doing has have had having will would shall should can could may might must also only
just very more most less least each every all any some both either neither one same other another own per via about
above below after before again further once while if else until up down out off too yet still already ever now they
them their he she his her we our you your i me my itself themselves new use used using make made makes get gets got
keep kept keeps need needs needed way part parts thing things work works line lines file files folder folders
whether given gives give like within upon across through during between among against toward towards onto either
instead rather etc ie eg via say says said`.split(/\s+/));

// The codebook's abbreviations and the symbols a notation rewrite uses for a word of prose.
const SYNONYMS = {
  default: ["dflt"], error: ["err"], errors: ["err"], config: ["cfg"], configuration: ["cfg", "config"],
  implementation: ["impl"], pull: ["pr"], request: ["pr"], worktree: ["wt"], worktrees: ["wt"],
  directory: ["dir"], directories: ["dirs", "dir"], folder: ["dir"], folders: ["dirs", "dir"],
  example: ["ex"], exit: ["ex"], command: ["cmd", "cli"], line: ["cli"], arguments: ["args"],
  argument: ["arg"], minutes: ["min"], minute: ["min"], seconds: ["s", "sec"], second: ["s", "sec"],
  milliseconds: ["ms"], bytes: ["b"], maximum: ["max"], minimum: ["min"], number: ["n", "num"],
  temporary: ["temp", "tmp"], repository: ["repo"], repositories: ["repos"], environment: ["env"],
  variable: ["var"], message: ["msg"], messages: ["msgs", "msg"], function: ["fn", "func"],
  decision: ["d"], decisions: ["d"], subagent: ["agent"], first: ["1st"], deadline: ["by"],
  approve: ["approval"], instead: ["over"], because: ["why"], reason: ["why"], once: ["1"],
  twice: ["2"], one: ["1"], two: ["2"], three: ["3"], four: ["4"], five: ["5"], six: ["6"],
  seven: ["7"], eight: ["8"], nine: ["9"], ten: ["10"], separated: ["sep"], description: ["desc"],
  information: ["info"], documentation: ["docs", "doc"], specification: ["spec"],
};

const NUMWORD = { zero: "0", one: "1", two: "2", three: "3", four: "4", five: "5", six: "6", seven: "7",
  eight: "8", nine: "9", ten: "10", once: "1", twice: "2" };

// Strip a common English ending, so "pinned" finds "pins" and "scanner" finds "scan".
export function stem(w) {
  let s = w.toLowerCase();
  for (const suf of ["ations", "ation", "ings", "ing", "ers", "er", "ies", "ied", "ed", "es", "ly", "s"]) {
    if (s.length - suf.length >= 3 && s.endsWith(suf)) {
      s = s.slice(0, -suf.length);
      if (suf === "ies" || suf === "ied") s += "y";
      break;
    }
  }
  // doubled final consonant left by -ed/-ing/-er: "pinned" -> "pinn" -> "pin"
  if (s.length >= 4 && /([b-df-hj-np-tv-z])\1$/.test(s)) s = s.slice(0, -1);
  return s;
}

const normNum = (n) => n.replace(/[,_](?=\d{3}\b)/g, "").replace(/^0+(?=\d)/, "");

// The exact anchors of a piece of text: what a rewrite must carry as it is.
export function anchorsOf(text) {
  const exact = new Map(); // normalised -> as written
  const add = (raw) => {
    const t = raw.trim().replace(/^[`"']|[`"',.;:)]+$/g, "");
    if (t.length < 2) return;
    exact.set(t.toLowerCase(), t);
  };
  let rest = String(text);
  // A short backtick span or quote is exact as a whole. A long one (a signature, a JSON shape, a sentence) is not: a
  // rewrite may shorten it fairly (`WriteJSON(path string, v any) error` to `WriteJSON(path,v)error`), so only the
  // names inside it are anchors, found below.
  const short = (s) => s.length <= 40 && s.trim().split(/\s+/).length <= 3;
  rest = rest.replace(/`([^`\n]+)`/g, (m, s) => {
    if (short(s)) add(s);
    else { const head = s.match(/^[\w.:$-]+/); if (head && head[0].length >= 3) add(head[0]); }
    return " " + s + " ";
  });
  rest = rest.replace(/"([^"\n]{2,})"/g, (m, s) => { if (short(s)) add(s); return " " + s + " "; });
  for (const m of rest.matchAll(/(?:~|\$\w+|\.{0,2})?\/?(?:[\w.-]+\/)+[\w.<>*-]*|[\w-]+\.(?:rs|ts|tsx|js|mjs|py|go|ml|mli|ex|exs|gleam|nim|lua|c|h|cpp|kt|zig|rb|json|toml|ya?ml|md|sh|zsh|sql|txt|lock|nimble|qml)\b/g)) add(m[0]);
  for (const m of rest.matchAll(/(?<![\w-])--?[a-z][\w-]*/g)) add(m[0]);
  for (const m of rest.matchAll(/\b[A-Z][A-Z0-9]*_[A-Z0-9_]+\b|\b[a-z]+_[a-z0-9_]+\b|\b[a-z]+[A-Z]\w*\b|\b[A-Z][a-z0-9]+[A-Z]\w*\b|\b\w+(?:::|\.)\w+\(?/g)) {
    if (!/^\d/.test(m[0]) && !/^(e\.g|i\.e)$/i.test(m[0])) add(m[0].replace(/\($/, ""));
  }
  const numbers = new Set();
  for (const m of rest.matchAll(/(?<![\w.])\d[\d,_.]*\d|(?<![\w.])\d/g)) numbers.add(normNum(m[0]));
  const words = new Set();
  for (const m of rest.matchAll(/[A-Za-z][A-Za-z'-]*[A-Za-z]|[A-Za-z]{2,}/g)) {
    const w = m[0].toLowerCase().replace(/'s$/, "");
    if (NUMWORD[w]) { numbers.add(NUMWORD[w]); continue; }
    if (w.length < 3 || STOP.has(w)) continue;
    for (const part of w.split("-")) if (part.length >= 3 && !STOP.has(part)) words.add(part);
  }
  return { exact: [...exact.values()], numbers: [...numbers], words: [...words] };
}

// Everything the rewrite carries, in the forms anchors are compared with.
function carrierOf(text) {
  const lower = String(text).toLowerCase().replace(/`/g, "");
  const flat = lower.replace(/[^a-z0-9./~$<>*_-]+/g, " ");
  const stems = new Set();
  for (const m of lower.matchAll(/[a-z][a-z0-9]*/g)) {
    stems.add(m[0]);
    stems.add(stem(m[0]));
  }
  const numbers = new Set();
  for (const m of lower.matchAll(/\d[\d,_.]*\d|\d/g)) numbers.add(normNum(m[0]));
  for (const [w, n] of Object.entries(NUMWORD)) if (new RegExp(`\\b${w}\\b`).test(lower)) numbers.add(n);
  return { lower, flat, stems, numbers, tight: lower.replace(/\s+/g, "") };
}

function hasWord(c, w) {
  if (c.stems.has(w) || c.stems.has(stem(w))) return true;
  for (const s of SYNONYMS[w] || []) if (c.stems.has(s) || c.numbers.has(s)) return true;
  // a word that is a prefix of a carried token or the other way round: "scanner" and "#scan", "pins" and "pinned"
  const sw = stem(w);
  if (sw.length >= 4) for (const s of c.stems) if (s.length >= 4 && (s.startsWith(sw) || sw.startsWith(s))) return true;
  return false;
}

function hasExact(c, e) {
  const l = e.toLowerCase().replace(/^[.:$@#]+/, "");
  if (c.lower.includes(l)) return true;
  if (/\s/.test(l) && c.tight.includes(l.replace(/\s+/g, ""))) return true;
  // a path written with its folder left off: its file name (`types.nim` for `src/types.nim`), or its last two parts
  if (l.includes("/")) {
    const parts = l.replace(/\/+$/, "").split("/");
    const last = parts[parts.length - 1];
    if (/\.\w+$/.test(last) && last.length >= 5 && c.lower.includes(last)) return true;
    if (parts.length >= 3 && c.lower.includes(parts.slice(-2).join("/"))) return true;
    return false;
  }
  // a file name written without its extension (`DECISIONS` for `DECISIONS.md`), when that name is not a plain word
  const base = e.replace(/\.\w+$/, "");
  if (base !== e && base.length >= 4 && /[A-Z0-9_-]/.test(base) && c.lower.includes(base.toLowerCase())) return true;
  return false;
}

// How much of a requirement the rewrite carries: an exact anchor weighs 3, a number 2, and a word by how rare it is
// among the requirements (`weight(w)`, 1 when not given), so a word every requirement shares counts for little.
export function coverage(req, carrier, weight = () => 1) {
  const a = typeof req === "string" ? anchorsOf(req) : req;
  const missing = { exact: [], numbers: [], words: [] };
  let have = 0, total = 0;
  for (const e of a.exact) { total += 3; if (hasExact(carrier, e)) have += 3; else missing.exact.push(e); }
  for (const n of a.numbers) { total += 2; if (carrier.numbers.has(n) || carrier.lower.includes(n)) have += 2; else missing.numbers.push(n); }
  for (const w of a.words) { const wt = weight(w); total += wt; if (hasWord(carrier, w)) have += wt; else missing.words.push(w); }
  return { share: total ? have / total : 1, total, missing };
}

// ln(1 + N/df): N requirements, df of them hold the word.
function rarity(anchorSets) {
  const df = new Map();
  for (const a of anchorSets) for (const w of new Set(a.words.map(stem))) df.set(w, (df.get(w) || 0) + 1);
  const n = anchorSets.length;
  return (w) => Math.log(1 + n / (df.get(stem(w)) || 1));
}

// Tags whose items a rewrite must never drop.
export const REQUIREMENT_TAGS = ["goal", "done-when", "need", "rule", "scope", "out", "own", "by", "report", "read",
  "ctx", "do", "!do", "when", "blk", "next", "Q"];

// The items of a source message: a notation message's tagged lines (a tag alone on its line heads a block), split at
// `;` into facts; a prose message's sentences and bullets, split at `;`.
export function itemsOf(source) {
  const items = [];
  let block = null;
  const lines = String(source).split("\n");
  const first = lines.find((l) => l.trim());
  const isNotation = /^\s*[a-z]+ re:/.test(first || "") || lines.filter((l) => /^\s*(?:[!a-z-]+|#\w+|\d+\.)(?::|\s|$)/.test(l)).length > lines.length / 2;
  lines.forEach((raw, i) => {
    const line = raw.trim();
    if (!line) return;
    if (/^[a-z]+ re:/.test(line) && i === lines.indexOf(raw)) { block = null; if (items.length === 0) return; }
    let tag = null, body = line;
    const t = line.match(/^(#\w[\w-]*|\d+\.|[!A-Za-z][\w-]*(?:\[[^\]]*\])?(?::[\w.-]+)?):\s*(.*)$/) || line.match(/^(\d+\.)\s*(.*)$/);
    if (isNotation && /^#\w[\w-]*$/.test(line)) { block = line; return; }
    if (t && isNotation) {
      tag = t[1].replace(/\[.*$/, "");
      body = t[2];
      if (!body) { block = tag; return; }
    } else if (isNotation && block) tag = block;
    const sentences = isNotation ? [body] : body.split(/(?<=[.!?])\s+(?=[A-Z(`"])/);
    for (const s of sentences) {
      for (const fact of s.split(/;\s*/)) {
        const f = fact.replace(/^[-*]\s+/, "").trim();
        if (f.replace(/[^A-Za-z0-9]/g, "").length < 3) continue;
        items.push({ line: i + 1, tag, text: f });
      }
    }
  });
  return items;
}

// A requirement is reported missing when the rewrite lacks one of its exact anchors or numbers, or carries less than
// `missing` of its weight; weakened when it carries less than `weak`. Set on the development tasks of the relay
// fixtures (see the README).
export const THRESHOLDS = { missing: 0.5, weak: 0.7 };

export function dropped(source, rewrite, { requirements = null, thresholds = THRESHOLDS } = {}) {
  const carrier = carrierOf(rewrite);
  const items = requirements
    ? requirements.map((r, i) => ({ line: null, index: i, tag: null, text: String(r) }))
    : itemsOf(source);
  const anchors = items.map((it) => anchorsOf(it.text));
  const weight = rarity(anchors);
  const out = items.map((it, i) => {
    const c = coverage(anchors[i], carrier, weight);
    const lostExact = c.missing.exact.length + c.missing.numbers.length > 0;
    const status = c.total === 0 ? "kept"
      : lostExact || c.share < thresholds.missing ? "missing"
      : c.share < thresholds.weak ? "weakened" : "kept";
    return { ...it, status, share: Number(c.share.toFixed(2)), missing_anchors: [...c.missing.exact, ...c.missing.numbers, ...c.missing.words] };
  });
  const isReq = (it) => !it.tag || REQUIREMENT_TAGS.includes(it.tag) || /^\d+\.$/.test(it.tag) || it.tag.startsWith("#") || it.tag.startsWith("need");
  const missing = out.filter((x) => x.status === "missing");
  const weakened = out.filter((x) => x.status === "weakened");
  return {
    items: out.length,
    kept: out.length - missing.length - weakened.length,
    missing: missing.sort((a, b) => Number(isReq(b)) - Number(isReq(a))),
    weakened,
    note: "Found by words, not meaning: an item restated in other words can show as missing, and a kept word can carry a changed meaning. Read each listed item against the rewrite; the round trip checks meaning.",
  };
}
