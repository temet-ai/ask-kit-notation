import { test } from "node:test";
import assert from "node:assert/strict";
import { lint } from "../notation.mjs";

const rules = (m) => lint(m).findings.map((f) => f.rule);

test("code names inside backticks pass, outside are found", () => {
  assert.deepEqual(rules("`decode_index` raises `GIndexError`"), []);
  assert.ok(rules("decode_index raises GIndexError").includes("bare-code-name"));
});

test("`>` only compares: one comparison passes, a chain is found", () => {
  assert.deepEqual(rules("`size`>`max_file`->skipped; fails>=3"), []);
  assert.deepEqual(rules("first:retry,probe,repair"), []);
});

test("a `>` inside backticks is not a finding; a chain in plain text is", () => {
  assert.deepEqual(rules("order: `a`,`b`; `x>y`"), []);
  assert.deepEqual(rules("retry > probe > repair"), ["gt-meaning", "gt-meaning"]);
  assert.deepEqual(rules("a -> b => c >= d"), []);
});

test("an arrow chain carrying a condition is found", () => {
  assert.ok(rules("commit → staged → deny if findings").includes("arrow-condition"));
  assert.deepEqual(rules("scan → dedup → write"), []);
  assert.ok(rules("judge T4->T4 passes only if C4 splits").includes("arrow-condition"));
});

test("v22 forms: an option with its consequence, a cause, a passed-on request", () => {
  const msg = ["decide re:T4 failing C4", "need:reader decide", "opt:",
    "judge T4 on its 6 parts only->T4 passes", "T4 waits until T5,T6,T8 commit, then reports again",
    "need:reader re-measure `build/components.json` at head (from temet-work-ui)",
    "blk:head `e35a5c9` cannot build export because T10 staleness guard works"].join("\n");
  assert.deepEqual(rules(msg), []);
});

test("= meaning 'is a kind of' is found", () => {
  assert.ok(rules("budget = a soft cap").includes("equals-meaning"));
  assert.deepEqual(rules("`cap`=8"), []);
});

test("alternatives under all without parentheses are found", () => {
  assert.ok(rules("all internal|CHANGELOG").includes("scope-of-or"));
  assert.deepEqual(rules("all (internal|CHANGELOG)"), []);
});

test("a chg line names its type in code, and each site with a file or (inf)", () => {
  assert.deepEqual(rules("chg new Class: `fit`"), ["chg-subject-not-code", "chg-site-unplaced"]);
  assert.deepEqual(rules("chg new `Kind` member: report tables"), ["chg-site-not-code"]);
  assert.deepEqual(rules("chg new `Class` member: `caps`@protocol.zig,`fit`@queue.zig else->light,`classify`(inf)"), []);
});

test("a file after @ is the codebook's place form, not a bare code name", () => {
  assert.deepEqual(rules("`fit`@src/daemon/queue.zig:139"), []);
});

test("token estimate and budget", () => {
  const l = lint("x".repeat(2100), { budget: 400 });
  assert.equal(l.estimated_tokens, 1000);
  assert.equal(l.over_budget, true);
});
