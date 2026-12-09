---
name: handover-notation
description: Read and write the session notation, a dense, tagged form that makes messages between Claude sessions and agents exact and unambiguous (briefs, mail, handoffs, status, findings, reviews, questions and answers, lessons, notes, descriptions of code). A message in it opens with a kind and `re:` (`status re:mike#704`) and its lines start with tags such as `goal:`, `done:`, `need:the operator`, `find:`, `D:`, `Q:`, `#types`, `chg`. Load it to read such a message, to write any message or note in it, or to translate one into plain English for a person.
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
- To see how a fresh reader will take a message: `ask` with `about: "notation"`, "check this message, meaning: <what
  it should say in plain English>". A fresh Claude translates it with the codebook alone, and every item it misread
  comes back with the fragment it came from.

## Translating for a person

When the operator or another person asks what a message, note or thread entry in the notation says, translate it into plain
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
