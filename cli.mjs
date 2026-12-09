#!/usr/bin/env node
// Command line for scripts and other programs: `node cli.mjs lint [--budget N] < message.txt` prints the
// pattern findings as JSON; `node cli.mjs codebook` prints the codebook. No model calls.
import { readFileSync } from "node:fs";
import { lint, make } from "./notation.mjs";

const [cmd, ...rest] = process.argv.slice(2);
const opt = (k) => { const i = rest.indexOf(`--${k}`); return i >= 0 ? rest[i + 1] : undefined; };
if (cmd === "lint") {
  const budget = opt("budget") ? Number(opt("budget")) : null;
  process.stdout.write(JSON.stringify(lint(readFileSync(0, "utf8"), { budget }), null, 1) + "\n");
} else if (cmd === "codebook") {
  process.stdout.write(make({ settings: { NOTATION_CODEBOOK: opt("file") } }).codebook());
} else {
  process.stderr.write("usage: cli.mjs lint [--budget N] < message | cli.mjs codebook [--file path]\n");
  process.exit(2);
}
