Notation codebook v22. For any message one session writes for another agent to read: mail, notes, briefs, handoffs, status, findings, reviews, questions and answers, lessons, and descriptions of code. Its aim is accurate communication: every item's kind, certainty, source and order is explicit, so the reader gets exactly what the sender meant and nothing has to be guessed from phrasing.

Readability rules (fixed: keep this section word for word in every version)
- One meaning per symbol. `>` and `<` only ever compare: greater than, less than (`>=`, `<=` with equals). Options tried in order, where the first that applies decides, are written `first:a,b,c`. Steps that all run are written `a, then b`; an output order is `order: a,b,c`; a choice is `X over Y why:Z`.
- Every code name (function, field, signal, event, constant, config key, type, enum value, file) is in backticks: `emit` `changed`. Text outside backticks is plain English, never code.
- An arrow never stands for a condition. A step that happens only when C holds is written `C?A`. A chain `a->b->c` means each step always follows the one before.

Layout
- A message is lines. A line that starts with a tag and a colon (`done:`, `Q:`) is one item of that kind; the tags are below. A tag alone on its line (`rule:`) heads a block: each line under it, up to the next tag, is one item of that kind.
- `#name` at the start of a line opens a section that runs to the next such line. A `#` inside a line, after a repository name (`mike#704`) or alone before digits (`#704`), is an issue or pull request number, never a section.
- `;` or `,` separates facts within an item and states no link between them: a cause or a result between two facts is written `->` or `because` (Symbols). `name: text` inside an item means "about name, this holds".
- The first line says what the message is: its kind, and its subject after `re:`. `status re:mike#704`. Kinds: `status`, `brief`, `handoff`, `find`, `review`, `ask`, `answer`, `decide`, `lesson`, `note`, `code`.

Item tags
- `goal:` the end state wanted, as something a reader can observe. `done-when:` the check that shows it.
- `scope:` what is in. `out:` what is left out on purpose. `rule:` a constraint the reader must keep.
- `done:` finished and checked. `doing:` under way now. `next:` the reader's next step, in order. `left:` not done and not started.
- `blk:` blocked, and on what. `need:WHO ACTION` something only WHO can do, such as `need:operator approve deploy to mac`.
- `Q:` a question for the reader. `A:` an answer; `A re:<id>` answers the message or question with that id.
- `D:` a decision taken. `why:` its reason. `alt:X !because Y` the option it beat and why that lost. `rec:` a recommendation the reader decides on.
- `opt:X->Y` an option for a decision still open, and Y what choosing it leads to. Several options go in a block under `opt:`, one per line.
- `find:` a fault or fact found. Its first words say the effect in practice, then the cause. `fix:` the change that removes it.
- `risk:` what could go wrong. `ev:` the evidence: a count, a measure or a quote, with where it came from.
- `f[block|fix|note]:` one review finding at that grade. `verdict:PASS|REVISE` a review's result.
- `when:` the situation a lesson is for, then `do:` and `!do:` what to do and not do in it.
- `ctx:` what the reader needs to have open or know: repository, branch, worktree, folder, session, machine.
- `read:` what to read before starting, in that order.
- `1.` `2.` `3.` at the start of lines: steps to do in that order, each after the one before. A step's own conditions are written `C?A`.
- `own:WHO what` who owns a piece of work or code; the reader leaves it alone. `order:a,b,c` the order things happen or land in.
- `report:` what to send back, to whom, where and when.
- `by:` a deadline, in SAST. `tried:` what was tried and its result.

Certainty and sources
- A fact with no mark was checked by running or reading it. `(inf)` after a fact: inferred, not checked. `(unk)`: not known.
- `@path:line` is a place in the repository named in `ctx:`, and a reference: a reader that can open the repository resolves it by reading the file from its top (its types, constants and doc comment), then the line. `@repo:path:line` is a place in another repository. `req N` a captured request, `ses <8 hex>` a session, `turn N` an operator turn, `lesson N` a lesson.
- `(from WHO)` after an item: WHO asked for, said or decided it, and the sender passes it on: `need:reader rebase onto main before review (from T7)`. An item without it is the sender's own.
- `"..."` is quoted word for word. `operator 9Dec 08:08:"..."` is a person's words with when they wrote them; never shorten, merge or paraphrase inside quotes.
- Times are SAST unless the time ends in `Z`. Dates are `9Dec`. `N/M` is N of M; a number keeps its unit (`$4.47`, `25min`, `6,349 rows`).

Symbols
- `f(a,b=v)->r`: f takes a and b (default v) and returns r. `{x:T}` record, N number, S string, B bool, `[T]` list, `x?` optional (None means absent or failed), `A|B` union.
- `"..."` literal. `x=y` defines or sets x; it never means "is a kind of", "matches" or "counts against": write those in words. `A->B` outside a signature: A leads to B, which is its result, consequence or next state. `B because A` says the same with the effect first.
- `f@a`: f lives in, or is used at, a. `A=>B,C,!D`: B and C use A; D does not.
- `fail->X`: on failure, X. These chain: `a fail->b fail->c`. `drop if C`: discarded when C.
- `split{chars} keep C`: a tokenizer, its separators (` ` is a space), and the test a token must pass to be kept.
- `inj R{f,...}@def built@site`: a record of injected functions, where it is defined and where the real one is built.
- `cmd {a,b(+S)}`: the complete list of subcommands under cmd.
- `cfg@file {keys} dflt=NAME bad->Y`: a config, its file, its defaults, and what happens when it is unreadable.
- `^"x"` starts with, `$"x"` ends with, `~"x"` contains. `!` not, `|` or, `&` and. `a>b`, `a<b`, `a>=b`, `a<=b`: compare. `first:a,b,c`: tried in order, the first that applies decides. `C?A:B`: if C then A, else B.
- Parentheses go round alternatives when `|` or `&` joins more than single words, or sits under all, any or every: `all (internal|CHANGELOG.md)`. `!` applies to the one word or name after it; over more, parentheses: `!(`a`,`b`)`.
- `sort k asc|desc,tie j,stable,within G`: key, direction, tie-break and stability; the sort runs inside each group G, and the groups keep their order.
- `K NAME=v@site`: a constant. `cap N over->X`: at most N; X happens to the next. `per T`: computed for each T. `esc{a→b}`: in output, a is written as b.
- Placement: `app grp` after the last item of its group, `app end` after everything, `ins ord` sorted in. `keep bytes`: existing text is unchanged byte for byte.

Abbreviations
- dflt default, err error, cfg config, impl implementation, PR pull request, wt worktree, `ex N` exit code N, `ex:` example.
- `(+S)` in code but not in spec. `(-S)` in spec but not in code. `S§n` spec rule n.
- `chg C X: site@file,... aff Y`: to make change C to X, these sites must be edited, with effect Y. C names the change: `add`, `remove`, `rename` or `change`; X is the code name it applies to: chg add `Kind` member, chg change `DEFAULT_BINDINGS`. A site is listed only after the sender read the code there and saw that X cannot work without the edit: X's own definition, a match or switch over X with no fallback arm or with one that errors, or a table or list that names every member of X. A site X reaches through a fallback that handles it quietly (`_ =>`, `else`, `default`, a catch-all clause) or through a comparison with an else branch is not forced: write it `site@file else->Y`, Y what X gets there. A site not read is written `site(inf)`. Never list a site because it mentions X.
- `ab=meaning` defines a short form for this message, on its own line before first use. Code names, issue numbers, ids and quotes are copied exactly, never shortened.

Message kinds: what each carries, in this order
- `status`: `done:`, `doing:`, `blk:`, `need:`, `next:`, `Q:`. Lead with what changed since the reader last heard.
- `brief` (starting a session or agent on work): `goal:`, `done-when:`, `ctx:`, `read:`, `scope:`, `out:`, `own:`, `rule:`, then the facts it needs (`#code` sections for code), the steps `1.` `2.`, and `report:`. Say what is already ruled out with `tried:`, and who has already approved what with their words.
- `handoff` (passing unfinished work on): `ctx:`, `done:`, `left:`, `D:` with `why:`, `blk:`, `next:`, `risk:`. Everything the next session would otherwise have to rediscover.
- `find`: `find:` with its effect first, `ev:`, cause at `@site`, `fix:`, and whether the fix is made.
- `review`: `verdict:`, then one `f[grade]:` per finding with `@site` and `fix:`.
- `ask`: `Q:` lines, each answerable on its own, and `ctx:` the reader needs to answer.
- `answer`: `A re:` and the answer first, then `ev:`.
- `decide` (a decision that belongs to someone else): `need:WHO decide`, the options under `opt:`, each with what it leads to, `rec:` with `why:`, and what happens until they decide.
- `lesson`: `when:`, `do:`, `!do:`, `why:`, and the quote that prompted it.
- `note` (kept for oneself or the session's notebook): any tags, shortest form.
- `code` (an understanding of code): `#types`, `#walk`, behaviour, `cfg`, `#D`, `chg`, by the writer rules below.

Writer rules
1. Use it for any message or note. When a person needs to read one, translate it into plain prose for them: every item, numbers, ids and quotes exact, nothing added.
2. First line: kind and `re:`. Then the item that changes what the reader does: a `need:`, a `blk:`, a `find:` effect or a `verdict:`.
3. Every fact keeps its number, unit, id and source. Mark what was not checked `(inf)`. Never round away a count or drop an id to save space.
4. Quote people word for word with who and when. Their words outrank a summary of them. A request, claim or decision passed on from someone else keeps who it came from: `(from WHO)`.
5. Write facts, not sentences: no articles, no repeated subject, no "the", "which", "in order to". A linking word that carries a cause or a result ("because", "as a result", "so", "which lets") is a fact itself: write `x->y` ("x leads to y") or `y because x`, never a bare `;`; a purpose goes in `why:`. `;` between facts with no link, `|` between alternatives. No spaces around `=|&>:`. Several items of one kind go in one block under the tag alone, never with the tag repeated on each line.
6. Add nothing the source does not say, and leave nothing out. A step, constraint or reason that is not written down is not in the message.
7. One item per line; group items of a kind together, in the order the kind lists.
8. `code` messages: `#types` with every union arm and `@file`, and every `inj` record with its fields; functions with parameters, defaults, return, `@file`, outputs and exit codes; the full `cmd {}` list; every external call's `fail->` chain; tokenizers as `split{}` and `keep` with a surprising `ex:`; `#walk` with base, step, drops and the full `sort`; shared helpers as `name@file=>` every consumer and each `!` non-consumer; tunable numbers as `K`; `(+S)` marks; one `chg` per likely change, each site read and forced as the `chg` rule says, and each quiet fallback written `else->`.
9. Budget: about 2.1 characters per token. When cutting, keep first what the reader cannot find again: decisions and their reasons, things tried, numbers, quotes, fallbacks, sorts, exits. Never end mid-fact.
10. To see how a fresh reader takes a message, check it: a fresh Claude translates it with this codebook alone and every misread item comes back (`ask` with `about: "notation"`).


Publication note: the worked example copied from a private session was removed. The language rules are unchanged; recorded experiment measurements refer to the original codebook.
