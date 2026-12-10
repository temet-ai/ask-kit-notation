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
- A fact marked `(inf)` was not checked; `(unk)` is not known; an unmarked fact was checked. `(from WHO)` after an item:
  WHO asked for or said it and the sender passes it on; an item without it is the sender's own.
- `;` between facts states no link. `x->y` is x leads to y (a cause, a result, a next state); `y because x` is the
  same with the effect first. `opt:X->Y` is an option still open and what choosing it leads to.
- Quotes are word for word. Names in backticks are exact code. Anything the message does not state is unknown: say so
  rather than guess.
- When you can open the repository, read each file the message names, starting at the top of the file (its types,
  constants and doc comment), before the lines the message points at. In the notation experiments a receiver that read
  the code it chose scored higher whatever the message's form: prose 5.81 to 6.65 out of 10, the bound notation 3.92
  to 5.06. The receivers that read files from the top gained most.
- `chg add`, `chg remove`, `chg rename` and `chg change` say what the change is. A `chg` site is one the sender read and
  saw the change cannot work without. `site@file else->Y` is a site the change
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
- Keep the links the source states: a cause or result as `->` or `because`, never a bare `;`; who a passed-on request
  came from as `(from WHO)`; what each open option leads to as `opt:X->Y`. These were all four of the claims lost when
  six real messages were rewritten with v21 and read back.
- Start a `chg` line with the change it describes (`chg add `Kind` member:`, `chg change `DEFAULT_BINDINGS`:`); read as
  plain `chg kind`, adding and changing were confused. Write a `chg` site only after reading the code there and seeing that the change cannot work without the edit: the
  type's own definition, a match with no fallback (or one that errors), a table listing every member. Give it as
  `site@file`. A site with a quiet fallback is `site@file else->Y`; a site you did not read is `site(inf)`. Change-impact
  lines were where notation handovers were most often false: 43 of 179 such claims (24%), against 71 of 4,173 others.
- To see how a fresh reader will take a message: `ask` with `about: "notation"`, "check this message, meaning: <what
  it should say in plain English>". A fresh Claude translates it with the codebook alone, and every item it misread
  comes back with the fragment it came from.

## Translating for a person

When a person asks what a message, note or thread entry in the notation says, translate it into plain
prose for them: every item, in the order of the message, with numbers, ids, paths and quotes kept exactly and nothing
added. Do it yourself with the codebook, or with `ask` (`about: "notation"`, "translate this message: ..."). Give the
person the translation, not the notation.

## What it gives the reader

- No guessing what a line is: an ask, a constraint, a blocker and a finding each carry their own tag.
- No guessing how sure the sender is: an unmarked fact was checked, `(inf)` was not.
- No guessing order or scope: steps are numbered, `first:a,b,c` means the first that applies decides, `>` only compares, `out:` and `own:` say what to
  leave alone.
- Every number, id, path and quote exactly as the sender had it.

On six real session mails, notes, thread entries and briefs rewritten in v22, a fresh Claude with only the codebook
read back every one of the sender's claims (fidelity 1.0 on all six), with no contradictions; so did seven short
messages about code that need `chg add`, `chg change`, `first:`, a comparison and a cause.

This skill and its codebook are v22 (10 Dec 2026). v22 gives a cause or result one form (`->` or `because`, never a bare
`;`), a passed-on request its source (`(from WHO)`) and an open option its consequence (`opt:X->Y`), from the claims the
v21 read-back lost (`results/notation-v21/` in neuralese-research). v20 gave `chg` one meaning (a site the change forces an edit at,
read by the sender) and made `@path` a reference a reader resolves from the file's top. v21 makes a `chg` line name its
change, gives `!` a scope, and makes `>` only compare (`first:a,b,c` for the first that applies), from the language audit (`research/notation_language_audit.md` in neuralese-research).
