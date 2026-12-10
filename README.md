# ask-kit-notation

An [ask-kit](https://github.com/temet-ai/ask-kit) kit for the session notation: the compact, tagged form Claude
sessions and agents use for messages to each other (briefs, mail, handoffs, status, findings, reviews, questions and
answers, lessons, notes and descriptions of code).

What `ask` answers with it (`about: "notation"`):

- **What a message in the notation says**, in plain English: a fresh sonnet translates it with the codebook alone.
- **Whether a message is ready to send**, by up to four checks:
  - *lint* (always, no model call): the codebook's readability rules, and `chg` lines whose changed type is not a code
    name, or whose sites name no code or give no file.
  - *code* (with a repository and commit, no model call): the sender's check of the message against the code. Names,
    quoted literals, constants, exit codes, files and what a function returns are looked up at that commit. Each `chg`
    site is read to see whether the change forces an edit there. It also returns where each name is (`bindings`). The
    bindings are for the sender: the message stays plain notation, since handles in the text made messages harder to
    read (3.92 against 4.83 out of 10, `research/bound_notation.md`).
  - *dropped* (with the message this one rewrites or relays, or a requirement list; no model call): every requirement
    the rewrite lost, with the paths, names, numbers and words that went.
  - *round trip* (with the sender's plain-English meaning; two model calls): a fresh sonnet translates the message with
    the codebook alone and a second call lists every claim it misread, with the message fragment.
- **What a symbol, tag or rule of the codebook means.**

It changes nothing. Translation and the round trip run `claude -p` (sonnet, no tools, no hooks, no MCP servers).

The codebook is `skill/handover-notation/references/codebook.md` (v22), and `skill/handover-notation/SKILL.md` tells a
session how to read, write, check and translate the notation. The v18 codebook the notation experiments used is kept
as it was in `research/notation_lab5/codebook.md`. On real session mail, notes, work-thread entries and briefs rewritten
in it by a fresh sonnet with the codebook alone, the round trip read back 0.97 to 1.0 of the sender's claims with no
contradictions (six messages from mike's capture, 9 Dec 2026, codebook v19).

## What the checks catch, on messages already on disk

The fixtures are the notation experiments' own records in this repository: the 102 messages of the verification run
with the verifier's verdict on each claim (`results/notation-verification/`), its 36 planted falsehoods
(`planted.json`), and the 48 relay chains of experiment 9 with the judge's mark for each requirement at each hop
(`results/notation-relay/`). The repository snapshots are read through git at commit `a00b587a`, as a sender's
repository would be. `test/fixtures.test.mjs` computes and asserts every number below.

Each check was developed on part of the fixtures and run on the rest only after it was frozen: the code checks on
experiment 5's 72 messages (held out: experiment 4's 30), the drop check on three relay tasks (diskwarden, flakeledger,
g; held out: releasewright, scopeguard, syncd). The held-out sets ran twice. After the first run, two unit tests found
two faults: a path counted as kept when its last word appeared anywhere in the rewrite, and a `chg` site the repository
lacks was reported twice. Both were fixed and the held-out sets ran again. Both runs' numbers are given; only the drop
check's changed.

### `chg` sites, checked against the code

Codebook v20 lists a `chg` site only when the sender has read it and the change cannot work without an edit there.
That means the type's own definition, a match with no fallback (or one that errors), or a table naming every member. A
site with a quiet fallback is written `site@file else->Y`; one not read is `site(inf)`. The check reports a site that
has a quiet fallback arm, that only compares with a member, that the repository lacks, that names no code, or that
never names the type or its members. Some sites it cannot settle: the changed thing has no type with members, or the
site only produces the type's values. Those it returns as `unchecked` with the reason.

Change-impact claims of the verifier, matched to the `chg` site of the message they came from (21 of 145 in
development and 16 of 34 held out matched no site and are left out):

| | False claims | True claims |
|---|---|---|
| Development: flagged | 17 of 30 | 7 of 64 |
| Development: unchecked | 11 of 30 | 28 of 64 |
| Development: passed as forced | 2 of 30 | 29 of 64 |
| Held out: flagged | 3 of 5 | 0 of 6 |
| Held out: unchecked | 2 of 5 | 2 of 6 |
| Held out: passed as forced | 0 of 5 | 4 of 6 |

Of the 7 true claims flagged in development, 6 name a site where a new member goes quietly to a fallback or an else
branch: `fit`, `schedule` and `removeAt` in buildgate, and `outage` in linkd. The check follows the codebook's rule, and
the verifier did not apply one rule: it marked "adding a `Class` member requires editing `fit`" true in one item and
false in another, on the same code. The 7th is `rules` in scopeguard's `hook.ml`, which the verifier marked true for one
message and false for another.

The lint rules for `chg` (no repository) check form only. On these v18 messages, written before the rule, they flag 23
of 30 false and 42 of 64 true claims in development, and 5 of 5 and 6 of 6 held out. They do not tell true from false
there; they make a v20 line say where each site is or mark it `(inf)`.

### Names, values and places, checked against the code

| | Development (72 messages) | Held out (30 messages) |
|---|---|---|
| Findings | 13 | 9 |
| on a claim the verifier marked false | 1 | 1 |
| on claims all marked true | 6 | 2 |
| on claims marked unclear or uncited | 0 | 3 |
| on no claim | 6 | 3 |
| Tier 1 of the verification run, same notation messages: tokens marked false | 244 of 1,495 | 97 of 353 |

The check stays quiet where tier 1 was noisy. Tier 1 failed on representation, not falsehood: signatures written for
the reader, constants set a line away, files the program writes at run time, quoted shapes with placeholders, and the
codebook's own symbols inside backticks. The 6 development findings on true claims are names the message shortened:
`BURSTS`, `WINDOW_S` and `QUIET_S` for longer constant names, `SEND0`, and `bin$t`. They break the codebook's "copy
names exactly", though the gloss behind them was true.

On the 36 planted falsehoods (each claim altered and checked against its original), it catches 2: 1 of 12 changed
numbers (`{2,}` to `{4,}`) and 1 of 12 swapped names (`daemon_tick returns -1`), and 0 of 12 negated conditions. It
flags none of the 36 originals. A changed number or swapped name in plain words, or a negated condition, needs a reader
of the code: the verification run's verifier with tools caught 35 of 36. A check bound to the names on a line was
tried for every number beside a name. On the development messages 66 of its findings fell on claims marked true and 3 on
claims marked false, because most such numbers come from a constant set elsewhere in the file. Only "`f` returns N" is checked.

### Requirements a rewrite or relay dropped

The judge marked each task requirement kept, partial, missing or contradicted at each hop. Missing marks are all in the
400-token arms; without a budget neither form dropped any. With the task's requirement list:

| | Dropped requirements reported | Kept requirements reported (false alarms) |
|---|---|---|
| Development (96 briefs) | 184 of 229 | 63 of 4,206 |
| Held out (96 briefs), second run | 43 of 55 | 235 of 3,920 |
| Held out, first run | 43 of 55 | 209 of 3,920 |

With only the source, the original instruction, and items found in it: development 95 of 229 dropped reported and 26 of
4,206 kept; held out 33 of 55 and 38 of 3,920 (first run 30 of 55 and 19 of 3,920). Here a requirement counts as
reported when the source item carrying it is reported and at least half of its anchors in that item are among the lost
ones.

The held-out false alarms run four times as high as development's (6.0% against 1.5% of kept requirements). The
held-out requirement lists use words and file names the briefs write differently ("become one single Change",
`DECISIONS.md` written "DECISIONS 3"). The check compares words, not meaning: read each item it lists against the
rewrite.

### What was not re-measured

The round trip's code and prompts are unchanged. The codebook it gives the translator grew from 10,770 (v19) to 11,908
characters: v20 gives `chg` one meaning (a site the change forces an edit at, which the sender read) and makes `@path` a
reference a reader resolves from the file's top; v21 makes a `chg` line name its change (`add`, `remove`, `rename`,
`change`), gives `!` a scope, and makes `>` only compare (`first:a,b,c` for the first that applies), from the language
audit (`research/notation_language_audit.md`). The readability section changed once, for `>`. The checks above are tools in this kit, not rules of the language. On the six real messages
of the v19 run, rewritten with v21 by the same script, the round trip read back 0.86 to 1.0 (four at 1.0), all six past
the bar with no contradiction, against 0.97 to 1.0 under v19; none of them used a form v20 or v21 changed
(`results/notation-v21/`). The four claims lost there were links and sources the codebook had no form for, and v22 gives
them one: a cause or result is `x->y` or `y because x`, never a bare `;`; a passed-on request ends `(from WHO)`; an
open option is `opt:X->Y` (12,733 characters). With v22 the six read back at 1.0, the four lost claims included, and
seven short messages written from the language audit's failure cases, which need `chg add`, `chg change`, `first:`, a
comparison and a cause, read back at 1.0 with each form in the sender's meaning; one run each
(`results/notation-v22/`).

## Files

`ask-kit.toml` (manifest), `notation.mjs` (lint, translate, roundtrip, check), `verify.mjs` and `repo.mjs` (the code
check), `dropped.mjs` (the drop check), `cli.mjs` (`lint`, `verify`, `dropped` and `codebook` from the shell),
`prompts/` (translate and compare), `scripts/`, `bench/questions.json`, `test/` (`node --test test/`).

Install on this machine: `ask-kit kit link /path/to/neuralese-research/kit/ask-kit-notation` (the kit
lives in the neuralese-research repository; `/path/to/ask-kit-notation` links to it). The skill:
`~/.claude/skills/handover-notation` links to `skill/handover-notation` on omit and is a copy on the Mac, infra and deus.
