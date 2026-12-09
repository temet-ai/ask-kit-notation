// A repository read at one commit, for the sender-side checks: its text files, where a name is defined, the body of a
// definition, and the members of a type. No model call; plain text search with patterns that hold across the
// languages the notation fixtures cover (C, Elixir, Gleam, Go, Kotlin, Lua, Nim, OCaml, QML/C++, Ruby, Rust,
// TypeScript, Zig). It finds definitions and match arms by their shape, not by parsing, so it can be wrong; every
// finding it feeds names the line it relied on.

import { spawnSync } from "node:child_process";

const SKIP_DIR = /(^|\/)(\.git|node_modules|target|dist|build|zig-cache|zig-out|_build|deps|vendor|\.venv|__pycache__)\//;
const SKIP_EXT = /\.(png|jpe?g|gif|webp|ico|svg|pdf|zip|gz|tgz|xz|bz2|jar|class|so|dylib|a|o|bin|wasm|ttf|otf|woff2?|lock|sum)$/i;
const MAX_FILE = 1 << 20;

function git(repo, args, input) {
  const p = spawnSync("git", ["-C", repo, ...args], { input, maxBuffer: 1 << 30 });
  if (p.error) throw new Error(`git did not run: ${p.error.message}`);
  if (p.status !== 0) throw new Error(`git ${args[0]} failed: ${String(p.stderr).trim().slice(0, 300)}`);
  return p.stdout;
}

// Read every text file under `path` of `repo` at `commit`. Paths are kept relative to `path`.
export function openRepo({ repo, commit = "HEAD", path = "" }) {
  if (!repo) throw new Error("openRepo needs `repo`, the path of a git repository");
  const sha = String(git(repo, ["rev-parse", "--verify", `${commit}^{commit}`])).trim();
  const prefix = path ? path.replace(/^\.?\/*/, "").replace(/\/*$/, "/") : "";
  const listing = String(git(repo, ["ls-tree", "-r", "-z", "-l", sha, "--", prefix || "."]));
  const wanted = [];
  for (const rec of listing.split("\0")) {
    const m = rec.match(/^\d+ blob ([0-9a-f]+)\s+(\d+)\t(.*)$/s);
    if (!m) continue;
    const [, obj, size, full] = m;
    if (Number(size) > MAX_FILE || SKIP_EXT.test(full)) continue;
    const rel = prefix && full.startsWith(prefix) ? full.slice(prefix.length) : full;
    if (SKIP_DIR.test("/" + rel)) continue;
    wanted.push({ obj, rel });
  }
  const files = new Map();
  if (wanted.length) {
    const out = git(repo, ["cat-file", "--batch"], wanted.map((w) => w.obj).join("\n") + "\n");
    let off = 0;
    for (const w of wanted) {
      const nl = out.indexOf(10, off);
      const header = out.subarray(off, nl).toString();
      const size = Number(header.split(" ")[2]);
      const body = out.subarray(nl + 1, nl + 1 + size);
      off = nl + 1 + size + 1;
      if (body.subarray(0, 8000).includes(0)) continue;
      files.set(w.rel, body.toString("utf8"));
    }
  }
  return new Repo({ repo, commit: sha, path: prefix.replace(/\/$/, ""), files });
}

// A repository from files in memory, for tests.
export function memoryRepo(files) {
  return new Repo({ repo: null, commit: null, path: "", files: new Map(Object.entries(files)) });
}

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
export const wordRe = (x, flags = "") => new RegExp((/^\w/.test(x) ? "(?<![\\w])" : "") + esc(x) + (/\w$/.test(x) ? "(?![\\w])" : ""), flags);

const DEF_KW = "fn|func|function|def|defp|defmacrop?|defmodule|proc|func|fun|method|let(?:\\s+rec)?|and|const|var|val|type|typedef|struct|enum|union|class|interface|trait|object|module|record|data\\s+class|sealed\\s+class|enum\\s+class|@type|@typep|@opaque|template|macro";
const MODS = "(?:(?:pub(?:\\([^)]*\\))?|export|static|async|inline|private|public|protected|internal|override|suspend|local|extern|unsafe|const|default|abstract|final|open|data|sealed|enum)\\s+)*";

export class Repo {
  constructor({ repo, commit, path, files }) {
    this.repo = repo;
    this.commit = commit;
    this.path = path;
    this.files = files;
    this._lines = new Map();
    this._all = null;
  }

  lines(f) {
    if (!this._lines.has(f)) this._lines.set(f, this.files.get(f).split("\n"));
    return this._lines.get(f);
  }

  // Files a path token names: the exact path, else every file ending in /token, else files whose name without its
  // extension is the token.
  resolve(token) {
    const t = token.replace(/^\.?\//, "").replace(/^@/, "");
    if (this.files.has(t)) return [t];
    const hits = [...this.files.keys()].filter((f) => f.endsWith("/" + t));
    if (hits.length) return hits;
    if (!/[./]/.test(t)) return [...this.files.keys()].filter((f) => f.replace(/^.*\//, "").replace(/\.\w+$/, "") === t);
    return [];
  }

  // Every line that holds x as a word, as {file, i (0-based), text}. Limited to `files` when given.
  grep(x, { files = null, re = null } = {}) {
    const r = re || wordRe(x);
    const out = [];
    for (const f of files || this.files.keys()) {
      const text = this.files.get(f);
      if (!text || !r.test(text)) continue;
      const ls = this.lines(f);
      for (let i = 0; i < ls.length; i++) if (r.test(ls[i])) out.push({ file: f, i, text: ls[i] });
    }
    return out;
  }

  has(x) {
    const r = wordRe(x);
    for (const t of this.files.values()) if (r.test(t)) return true;
    return false;
  }

  hasText(x) {
    for (const t of this.files.values()) if (t.includes(x)) return true;
    return false;
  }

  // Lines that define `name`: a keyword form (`fn name`, `def name`, `type name`, `enum Name`, `@type name ::`), an
  // assignment at the start of a line (`Name* = enum`, `const NAME =`, `name = function`), a C-style function
  // definition, or a Go or Kotlin method.
  definitions(name, { files = null } = {}) {
    const n = esc(name.split(/[.:#]/).pop());
    const res = [
      new RegExp(`(?:^|[\\s(])${MODS}(?:${DEF_KW})\\s+(?:\\([^)]*\\)\\s*)?(?:[\\w.*&]+\\s*\\.\\s*)?${n}(?![\\w])`),
      new RegExp(`^\\s*${MODS}(?:[\\w.]+\\.)?${n}\\s*\\*?\\s*(?::[^=\\n]*)?=(?!=)`),
      new RegExp(`^[A-Za-z_][\\w\\s\\*&:<>,]*[\\s\\*&:]${n}\\s*\\([^;]*$`),
      new RegExp(`^\\s*func\\s*\\([^)]*\\)\\s*${n}\\s*\\(`),
      new RegExp(`^\\s*(?:local\\s+)?function\\s+[\\w.:]*[.:]?${n}\\s*\\(`),
      new RegExp(`^\\s*#define\\s+${n}\\b`),
      new RegExp(`^\\s*(?:readonly\\s+)?(?:property\\s+\\w+\\s+)?${n}\\s*\\([^)]*\\)\\s*(?::\\s*[\\w<>\\[\\]|. ]+)?\\s*\\{\\s*$`),
    ];
    const out = [];
    for (const hit of this.grep(name.split(/[.:#]/).pop(), { files })) {
      if (/^\s*(\/\/|#(?!define)|--|\*|\/\*|%|;)/.test(hit.text)) continue;
      if (res.some((r) => r.test(hit.text))) out.push(hit);
    }
    return out;
  }

  // The lines of the definition that starts at line i of file f: to the brace that closes the first `{` (when one
  // opens within the next lines of the signature), else every following line indented deeper than the first, plus a
  // closing `end`. At most `cap` lines.
  body(f, i, cap = 300) {
    const ls = this.lines(f);
    const indent = (s) => s.match(/^\s*/)[0].replace(/\t/g, "    ").length;
    const head = ls[i];
    let braceLine = -1;
    if (!/\bdo\s*(#.*)?$/.test(head) && !/^\s*(def|defp)\s/.test(head)) {
      for (let j = i; j < Math.min(ls.length, i + 8); j++) {
        const s = ls[j].replace(/"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'/g, '""');
        if (s.includes("{")) { braceLine = j; break; }
        if (j > i && (/;\s*$/.test(s) || s.trim() === "" || indent(s) <= indent(head) && !/^\s*[)\]]/.test(s))) break;
      }
    }
    const end = Math.min(ls.length, i + cap);
    if (braceLine >= 0) {
      let depth = 0, started = false;
      for (let j = braceLine; j < end; j++) {
        const s = ls[j].replace(/"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)'|\/\/.*$/g, '""');
        for (const ch of s) {
          if (ch === "{") { depth++; started = true; } else if (ch === "}") depth--;
        }
        if (started && depth <= 0) return { file: f, start: i, end: j, lines: ls.slice(i, j + 1) };
      }
      return { file: f, start: i, end: end - 1, lines: ls.slice(i, end) };
    }
    const base = indent(head);
    let j = i + 1;
    for (; j < end; j++) {
      const s = ls[j];
      if (!s.trim()) continue;
      if (indent(s) <= base) {
        if (/^\s*(end\b|\}|\)|\]|;;)/.test(s)) j++;
        break;
      }
    }
    // a definition that continues on unindented `|` lines (OCaml, TypeScript unions)
    while (j < end && /^\s*\|/.test(ls[j])) j++;
    return { file: f, start: i, end: j - 1, lines: ls.slice(i, j) };
  }

  // The members of a type or enum named `name` (case as given, else any case): what its definition lists, as the
  // forms code writes them in (`heavy` is used as `.heavy`, `:up` as `:up`, `"feat"` as `"feat"`). Also Go constants
  // declared with the type and Kotlin classes that extend it.
  members(name) {
    const bare = name.split(/[.:#]/).pop();
    const code = [...this.files.keys()].filter((f) => isCode(f) && !isTest(f));
    const defsOf = (n) => this.definitions(n, { files: code }).filter((d) => typeLike(d.text, n)).map((d) => ({ ...d, name: n }));
    let defs = defsOf(bare);
    if (!defs.length) {
      const alt = new Set();
      for (const f of code) for (const m of this.files.get(f).matchAll(new RegExp(`(?<![\\w])(${esc(bare)}(?:_t)?)(?![\\w])`, "gi"))) alt.add(m[1]);
      for (const a of alt) if (a !== bare) defs = defs.concat(defsOf(a));
    }
    const out = new Map();
    const KW = /^(pub|const|enum|type|struct|union|class|object|data|sealed|val|var|let|fn|fun|func|def|case|of|is|when|match|with|override|private|public|internal|return|if|else|end|do|in|and|or|not|true|false|nil|null|none|some|ok|error|self|this|string|int|bool|float|u8|u16|u32|u64|i32|i64|usize|f64|void|opaque|typedef|record|interface|module|deriving|derive|impl|where|import|export|from|static)$/i;
    const add = (m, form) => {
      if (m.length < 2 || KW.test(m) || m === bare) return;
      if (!out.has(m)) out.set(m, new Set());
      out.get(m).add(form);
    };
    for (const d of defs) {
      const b = this.body(d.file, d.i, 120);
      let text = b.lines.join("\n");
      text = text.slice(Math.max(0, text.search(wordRe(d.name))) + d.name.length);
      // stop at the first method or nested definition inside the type
      const stop = text.search(/\n\s*(?:pub\s+)?(?:fn|fun|func|def|proc|method|const|static|impl|override)\s/);
      if (stop > 0) text = text.slice(0, stop);
      text = text.replace(/\/\/[^\n]*|#[^\n]*|\(\*[\s\S]*?\*\)|\/\*[\s\S]*?\*\//g, " ");
      // a member's payload is not a member: drop (...) and, inside the outer braces, nested {...}
      for (let k = 0; k < 3; k++) text = text.replace(/\([^()]*\)/g, " ");
      const open = text.indexOf("{");
      if (open >= 0 && open < 40) {
        let inner = text.slice(open + 1);
        for (let k = 0; k < 3; k++) inner = inner.replace(/\{[^{}]*\}/g, " ");
        text = text.slice(0, open + 1) + inner.replace(/\}[\s\S]*$/, "");
      }
      for (const m of text.matchAll(/%[wi][[(]([^\])]*)[\])]/g)) for (const w of m[1].trim().split(/\s+/)) add(w, w);
      for (const m of text.matchAll(/:([a-z_][\w?!]*)/g)) add(m[1], `:${m[1]}`);
      for (const m of text.matchAll(/"([^"\n]{1,40})"/g)) add(m[1], `"${m[1]}"`);
      for (const m of text.matchAll(/(?:^|[{,|(\n]|\benum\b|=)\s*([A-Za-z_]\w*)/g)) add(m[1], m[1]);
    }
    // Go: `KindAge Kind = "age"` and the like; Kotlin: `class X(...) : Name()`
    for (const f of code) {
      const t = this.files.get(f);
      for (const m of t.matchAll(new RegExp(`^\\s*([A-Za-z_]\\w*)\\s+${esc(bare)}\\s*=`, "gm"))) add(m[1], m[1]);
      for (const m of t.matchAll(new RegExp(`(?:class|object)\\s+(\\w+)[^\\n{]*:\\s*${esc(bare)}\\b`, "g"))) add(m[1], m[1]);
    }
    return { name: bare, defs, members: out };
  }
}

// A line that defines a type named `name` (not one that imports it, or a function that returns it).
function typeLike(line, name) {
  if (/^\s*(import|use|from|require|include|alias|open|export\s*\{|export\s+type\s*\{)\b/.test(line)) return false;
  const n = esc(name);
  return new RegExp(`^\\s*(?:(?:pub(?:\\([^)]*\\))?|export|declare|public|private|internal|protected|abstract|final|open|static|and)\\s+)*(?:enum(?:\\s+class)?|type|union|struct|class|interface|sealed\\s+(?:class|interface)|data\\s+class|@typep?|@opaque|object|typedef\\s+(?:enum|struct|union))\\s+${n}(?![\\w])(?!\\s+\\w+\\s*\\()`).test(line)
    || new RegExp(`(?<![\\w.])${n}\\s*\\*?\\s*(?::[^=\\n]*)?=\\s*(?:enum|union|struct|object|ref\\s+object|\\{|\\||"|:\\w)`).test(line);
}

const CODE_FILE = /\.(rs|ts|tsx|js|mjs|cjs|py|go|ml|mli|ex|exs|gleam|nim|lua|c|h|cc|cpp|hpp|kt|kts|java|zig|rb|swift|scala|cs|qml|sh|zsh|bash|sql|erl|hrl|hs|fs|dart|php|pl|r|jl|vue|svelte)$/i;
export const isCode = (f) => CODE_FILE.test(f);
export const isTest = (f) => /(^|\/)(tests?|spec|__tests__)\/|_test\.\w+$|\.test\.\w+$|_spec\.\w+$|Test\.\w+$/.test(f);
