---
name: handover-notation
description: Read and write the session notation, a dense, tagged form that makes messages between Claude sessions and agents exact and unambiguous (briefs, mail, handoffs, status, findings, reviews, questions and answers, lessons, notes, descriptions of code). A message in it opens with a kind and `re:` (`status re:mike#704`) and its lines start with tags such as `goal:`, `done:`, `need:operator`, `find:`, `D:`, `Q:`, `#types`, `chg`. Load it to read such a message, to write any message or note in it, or to translate one into plain English for a person.
---

# Session notation

A way of writing a message so the reader gets exactly what the sender meant. Each line says what kind of item it is (a
goal, a step, a rule, a finding, a decision, a question, a need), whether it was checked, where it came from and in
what order it applies, so nothing has to be guessed from phrasing. Facts keep every number, id, path and quote; the
words that carry no information go. The rules are in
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
- When you can open the repository, read each file the message names, starting at the top of the file (its types,
  constants and doc comment), before the lines the message points at. In the notation experiments a receiver that read
  the code it chose scored higher whatever the message's form: prose 5.81 to 6.65 out of 10, the bound notation 3.92
  to 5.06. The receivers that read files from the top gained most.
- A `chg` site is one the sender read and saw the change cannot work without. `site@file else->Y` is a site the change
  passes through quietly, getting Y; `site(inf)` is one the sender did not read.
- For a plain-English reading without loading the codebook, use `ask` with `about: "notation"`: "translate this
  message: ...".

## Writing a message

- Use it whenever you choose to: mail, briefs to spawned sessions and subagents, work-thread entries, session notes,
  your own working notes, any message.
- Open with the kind and `re:`. Put first what changes what the reader does: a `need:`, a `blk:`, a finding's effect,
  a verdict.
- Follow the order the codebook gives for the kind. Group items of one kind in one block.
- Keep every number with its unit, every id, path and line, and every quote with who said it and when. Add nothing the
  source does not say.
- Never drop a requirement to save length: a `goal:`, `done-when:`, `need:`, `rule:`, `scope:`, `out:`, `own:`, `by:`,
  `report:`, a numbered step, or a constraint's path, name or number. Shorten its words or go over the budget and say
  by how much. Under a 400-token budget, briefs relayed through four agents kept 0.82 of their requirements in the
  notation against 0.92 in prose, because the notation met the budget by dropping them.
- Write a `chg` site only after reading the code there and seeing that the change cannot work without the edit: the
  type's own definition, a match with no fallback (or one that errors), a table listing every member. Give it as
  `site@file`. A site with a quiet fallback is `site@file else->Y`; a site you did not read is `site(inf)`. Change-impact
  lines were where notation handovers were most often false: 43 of 179 such claims (24%), against 71 of 4,173 others.
- Before sending:
  - a message about code: check it against the repository at the commit you read: `ask` with `about: "notation"`,
    "check this message against <repo> at <commit>". It finds names, values, places and `chg` sites the code does not
    hold, with no model call. It also lists where each name is (`bindings`): those are for you; the message stays
    plain notation, since handles in the text made messages harder to read (3.92 against 4.83 out of 10).
  - a rewrite or relay of another message: "check this message against its source: <source>". Every requirement it
    lost comes back with the paths, names and numbers that went.
  - any message a fresh reader must get right: "check this message, meaning: <what it should say in plain English>".
    A fresh Claude translates it with the codebook alone, and every item it misread comes back with the fragment it
    came from.

## Translating for a person

When a person asks what a message, note or thread entry in the notation says, translate it into plain
prose for them: every item, in the order of the message, with numbers, ids, paths and quotes kept exactly and nothing
added. Do it yourself with the codebook, or with `ask` (`about: "notation"`, "translate this message: ..."). Give the
person the translation, not the notation.

## What it gives the reader

- No guessing what a line is: an ask, a constraint, a blocker and a finding each carry their own tag.
- No guessing how sure the sender is: an unmarked fact was checked, `(inf)` was not.
- No guessing order or scope: steps are numbered, `>` means only "first that applies", `out:` and `own:` say what to
  leave alone.
- Every number, id, path and quote exactly as the sender had it.

On real session mail, notes, thread entries and briefs rewritten in it, a fresh Claude with only the codebook read back
0.97 to 1.0 of the sender's claims, with no contradictions.

This skill and its codebook are v20 (9 Dec 2026). v20 added the `chg` rule, the rule against dropping requirements, the
check against code and against a source, and reading named files from the top.
