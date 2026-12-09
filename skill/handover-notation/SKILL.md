---
name: handover-notation
description: Read and write the session notation, a compact, tagged form for messages between Claude sessions and agents (briefs, mail, handoffs, status, findings, reviews, questions and answers, lessons, notes, descriptions of code). A message in it opens with a kind and `re:` (`status re:mike#704`) and its lines start with tags such as `goal:`, `done:`, `need:the operator`, `find:`, `D:`, `Q:`, `#types`, `chg`. Load it to read such a message, or to write a message whose only reader is another agent.
---

# Session notation

A message one agent writes for another, in tagged lines. Each line says what kind of item it is (a goal, a step, a
rule, a finding, a decision, a question, a need), so the reader finds what it must act on without reading prose for
it. Facts keep every number, id, path and quote; articles and linking words go. The rules are in
`references/codebook.md`. Read it in full before reading or writing a message: each symbol and tag has exactly one
meaning there.

## Reading a message

- The first line gives the kind (`brief`, `status`, `handoff`, `find`, `review`, `ask`, `answer`, `decide`, `lesson`,
  `note`, `code`) and the subject after `re:`.
- A tag alone on its line heads a block; every line under it is an item of that kind until the next tag.
- `need:WHO` is something only WHO can do. `blk:` is what stops the work. `next:` and `1.` `2.` are steps in order.
- A fact marked `(inf)` was not checked; `(unk)` is not known; an unmarked fact was checked.
- Quotes are word for word. Names in backticks are exact code. Anything the message does not state is unknown: say so
  rather than guess.
- For a plain-English reading without loading the codebook, use `ask` with `about: "notation"`: "translate this
  message: ...".

## Writing a message

- Write it only when every reader is an agent: session mail, a brief to a spawned session or subagent, a work-thread
  handoff, a session note. Anything the operator reads (a reply, a report, an issue, a pull request, a commit message, a page)
  is plain prose.
- Open with the kind and `re:`. Put first what changes what the reader does: a `need:`, a `blk:`, a finding's effect,
  a verdict.
- Follow the order the codebook gives for the kind. Group items of one kind in one block.
- Keep every number with its unit, every id, path and line, and every quote with who said it and when. Add nothing the
  source does not say.
- Check it before sending: `ask` with `about: "notation"`, "check this message, meaning: <what it should say in plain
  English>". A fresh Claude translates it with the codebook alone, and every item it misread comes back with the
  fragment it came from. Fix those and send.

## What to expect from it

On session mail, notes, thread entries and briefs, which are already written in terse English, a message in the
notation is about 0.9 of the prose's length, and a fresh Claude reads back 0.97 to 1.0 of its claims. Its gain is that
every item is labelled, not that it is short. It is shortest on working notes kept for oneself, about half of prose.
