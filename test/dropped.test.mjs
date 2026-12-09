import { test } from "node:test";
import assert from "node:assert/strict";
import { dropped, itemsOf } from "../dropped.mjs";

const source = [
  "brief re:g scanner",
  "goal:`src/scan.nim` walks roots, writes index",
  "rule:",
  "no push; commit locally",
  "#store",
  "index at `~/.local/share/g/index`; visits trimmed to last 5,000 on reindex",
  "pinned folders get kind `pinned`",
].join("\n");

test("a notation source's items are its tagged lines and block items, split at ;", () => {
  const items = itemsOf(source);
  assert.deepEqual(items.map((i) => i.tag), ["goal", "rule", "rule", "#store", "#store", "#store"]);
});

test("a rewrite that keeps every requirement is quiet", () => {
  const r = dropped(source, "brief re:g\ngoal:`src/scan.nim` walks roots,writes index\nrule:no push;local commit\nindex `~/.local/share/g/index`;visits trimmed to last 5000 on reindex;pinned folders kind `pinned`");
  assert.deepEqual(r.missing, []);
});

test("a rewrite that drops a path or a number lists it, with what went", () => {
  const r = dropped(source, "brief re:g\ngoal:`src/scan.nim` walks roots,writes index\nrule:no push;local commit\nvisits trimmed on reindex;pinned folders kind `pinned`");
  const lost = r.missing.map((x) => x.text);
  assert.ok(lost.includes("index at `~/.local/share/g/index`"));
  assert.ok(r.missing.find((x) => x.text.startsWith("visits")).missing_anchors.includes("5000"));
});

test("an explicit requirement list is checked item by item; codebook abbreviations count", () => {
  const r = dropped(null, "roots dflt `/path/to/projects`", { requirements: ["The default root is /path/to/projects.", "Commits have clear messages."] });
  assert.deepEqual(r.missing.map((x) => x.index), [1]);
});
