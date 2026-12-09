import { test } from "node:test";
import assert from "node:assert/strict";
import { memoryRepo } from "../repo.mjs";
import { verify, parseChg } from "../verify.mjs";

const repo = memoryRepo({
  "src/model.rs": [
    "pub enum Mode {",
    "    Fast,",
    "    Slow,",
    "}",
    "pub const LIMIT: u32 = 30;",
  ].join("\n"),
  "src/run.rs": [
    "pub fn cost(m: Mode) -> u32 {",
    "    match m {",
    "        Mode::Fast => 1,",
    "        Mode::Slow => 2,",
    "    }",
    "}",
    "",
    "pub fn label(m: Mode) -> &'static str {",
    "    match m {",
    "        Mode::Fast => \"fast\",",
    "        _ => \"other\",",
    "    }",
    "}",
    "",
    "pub fn heavy(m: Mode) -> bool {",
    "    if m == Mode::Slow { true } else { false }",
    "}",
    "",
    "pub fn exit_code(ok: bool) -> i32 {",
    "    if ok { return 0; }",
    "    std::process::exit(3);",
    "}",
  ].join("\n"),
});

const rules = (m) => verify(m, repo).findings.map((f) => f.rule);

test("a chg site the change forces passes: an exhaustive match, the type's own definition", () => {
  assert.deepEqual(rules("chg new `Mode` member: `cost`@run.rs,`Mode`@model.rs"), []);
});

test("a chg site with a quiet fallback arm is found, unless written else->", () => {
  assert.deepEqual(rules("chg new `Mode` member: `label`@run.rs"), ["chg-site-fallback"]);
  assert.deepEqual(rules("chg new `Mode` member: `label`@run.rs else->\"other\""), []);
});

test("a chg site that only compares with a member is found", () => {
  assert.deepEqual(rules("chg new `Mode` member: `heavy`@run.rs"), ["chg-site-compare"]);
});

test("a chg site marked (inf) is not checked; one the repository lacks is found", () => {
  assert.deepEqual(rules("chg new `Mode` member: `heavy`(inf)"), []);
  assert.deepEqual(rules("chg new `Mode` member: `nothere`@run.rs"), ["chg-site-unknown"]);
});

test("chg sites parse with files, groups, else-> and (inf)", () => {
  const c = parseChg("chg new `Class`: `caps`,`budgetCost`@protocol.zig; `fit`@queue.zig else->light; types.ml{all_rules,rule_to_string}, `x`(inf); missed->light");
  assert.equal(c.subjectName, "Class");
  assert.deepEqual(c.sites.map((s) => [s.name, s.file]), [["caps", "protocol.zig"], ["budgetCost", "protocol.zig"], ["fit", "queue.zig"], ["all_rules", "types.ml"], ["rule_to_string", "types.ml"], ["x", null]]);
  assert.equal(c.sites[2].fallbackNoted, true);
  assert.equal(c.sites[5].inferred, true);
  assert.deepEqual(c.notes, ["missed->light"]);
});

test("names, constants, literals, exit codes and returns are checked against the code", () => {
  assert.deepEqual(rules("`cost`: `Mode`->N; K `LIMIT`=30; \"fast\"; ex 3; `exit_code` returns 0"), []);
  assert.deepEqual(rules("`costs`: `Mode`->N"), ["unknown-name"]);
  assert.deepEqual(rules("K `LIMIT`=40"), ["value-mismatch"]);
  assert.deepEqual(rules("label gives \"quick\""), ["literal-not-found"]);
  assert.deepEqual(rules("bad mode->ex 4"), ["exit-not-found"]);
  assert.deepEqual(rules("`exit_code` returns 7"), ["return-not-found"]);
  assert.deepEqual(rules("`cost`@model.rs"), ["not-in-file"]);
});

test("bindings are returned for the sender, and a person's quoted words are not checked", () => {
  const r = verify("`cost` and `label`; operator 9Dec 08:08:\"make it robust\"", repo);
  assert.deepEqual(r.findings, []);
  assert.equal(r.bindings.cost, "src/run.rs:1");
});
