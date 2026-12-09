#!/usr/bin/env node
// Command line for scripts and other programs. No model calls.
//   node cli.mjs lint [--budget N] < message.txt                     the pattern findings, as JSON
//   node cli.mjs verify --repo DIR [--commit REV] [--path SUB] < message.txt
//                                                                    names, values, files and chg sites against the code
//   node cli.mjs dropped --source source.txt < rewrite.txt            the requirements the rewrite dropped
//   node cli.mjs codebook [--file path]                              the codebook
import { readFileSync } from "node:fs";
import { lint, make, verify, dropped } from "./notation.mjs";

const [cmd, ...rest] = process.argv.slice(2);
const opt = (k) => { const i = rest.indexOf(`--${k}`); return i >= 0 ? rest[i + 1] : undefined; };
const out = (x) => process.stdout.write(JSON.stringify(x, null, 1) + "\n");
if (cmd === "lint") {
  const budget = opt("budget") ? Number(opt("budget")) : null;
  out(lint(readFileSync(0, "utf8"), { budget }));
} else if (cmd === "verify" && opt("repo")) {
  out(verify(readFileSync(0, "utf8"), { repo: opt("repo"), commit: opt("commit") || "HEAD", path: opt("path") || "" }));
} else if (cmd === "dropped" && opt("source")) {
  out(dropped(readFileSync(opt("source"), "utf8"), readFileSync(0, "utf8")));
} else if (cmd === "codebook") {
  process.stdout.write(make({ settings: { NOTATION_CODEBOOK: opt("file") } }).codebook());
} else {
  process.stderr.write("usage: cli.mjs lint [--budget N] < message | cli.mjs verify --repo DIR [--commit REV] [--path SUB] < message | cli.mjs dropped --source FILE < rewrite | cli.mjs codebook [--file path]\n");
  process.exit(2);
}
