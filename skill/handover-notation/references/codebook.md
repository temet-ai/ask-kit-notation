Notation codebook v18. Works for any codebase.

Readability rules (fixed: keep this section word for word in every version)
- One meaning per symbol. `>` only ever means "tried in order; the first that applies decides". Steps that all run are written `a, then b`; an output order is `order: a,b,c`; a choice is `X over Y why:Z`.
- Every code name (function, field, signal, event, constant, config key, type, enum value, file) is in backticks: `emit` `changed`. Text outside backticks is plain English, never code.
- An arrow never stands for a condition. A step that happens only when C holds is written `C?A`. A chain `a->b->c` means each step always follows the one before.

Layout
- `#name` opens a section that runs to the next `#`. `#types` holds shared types, `#walk` how entries are found and ordered, `#D` decisions.
- `;`, `,` or a newline separates facts. `name: text` means "about name, this holds".

Symbols
- `f(a,b=v)->r`: f takes a and b (default v) and returns r. `{x:T}` record, N number, S string, B bool, `[T]` list, `x?` optional (None means absent or failed), `A|B` union.
- `"..."` literal. `x=y` defines or sets x; it never means "is a kind of", "matches" or "counts against": write those in words. `A->B` outside a signature means A becomes B.
- `f@a`: f lives in, or is used at, a. `A=>B,C,!D`: B and C use A; D does not.
- `fail->X`: on failure, X. These chain: `a fail->b fail->c`. `drop if C`: discarded when C.
- `split{chars} keep C`: a tokenizer, its separators (` ` is a space), and the test a token must pass to be kept.
- `inj R{f,...}@def built@site`: a record of injected functions, where it is defined and where the real one is built.
- `cmd {a,b(+S)}`: the complete list of subcommands under cmd.
- `cfg@file {keys} dflt=NAME bad->Y`: a config, its file, its defaults, and what happens when it is unreadable.
- `^"x"` starts with, `$"x"` ends with, `~"x"` contains. `!` not, `|` or, `&` and. `a>b>c`: tried in order, first match wins. `C?A:B`: if C then A, else B.
- Parentheses go round alternatives when `|` or `&` joins more than single words, or sits under all, any or every: `all (internal|CHANGELOG.md)`.
- `sort k asc|desc,tie j,stable,within G`: key, direction, tie-break and stability; the sort runs inside each group G, and the groups keep their order.
- `K NAME=v@site`: a constant. `cap N over->X`: at most N; X happens to the next. `per T`: computed for each T. `esc{a→b}`: in output, a is written as b.
- Placement: `app grp` after the last item of its group, `app end` after everything, `ins ord` sorted in. `keep bytes`: existing text is unchanged byte for byte.

Abbreviations
- dflt default, err error, `ex N` exit code N, `ex:` example.
- `(+S)` in code but not in spec. `(-S)` in spec but not in code. `S§n` spec rule n.
- `why:` reason. `alt:X !because Y`: rejected X and why it lost.
- `chg X: site:edit,... aff Y`: to make change X, make these edits, with effect Y.
- `ab=meaning` defines a short form. Code names are copied exactly.

Writer rules
1. `#types`: cross-module types with every union arm and `@file`, and every `inj` record with its fields.
2. Functions: name, parameters, defaults, return, `@file`, outputs, exit codes. Give the full `cmd {}` list and how its siblings differ.
3. Every external call (process, file, env) gets its full `fail->` chain.
4. Tokenizers: `split{}`, `keep`, and an `ex:` with a surprising result.
5. `#walk`: base, step, drops with reason, the full `sort` form, and whether input order is kept.
6. Shared helpers: `name@file=>` every consumer and each `!` non-consumer.
7. Decisions: `why:`, `alt:`, `S§n`.
8. Tunable numbers as `K`. Mark `(+S)`. Where code and spec differ, give what the code does.
9. `chg`: one per likely change. Always include one for a new enum member: every table that maps it, with its `@file`, and what silently breaks if one is missed.
10. Budget: about 2.1 characters per token; aim for 760 to 820 characters. No spaces around `=|&>:`, no articles.
11. Priority: first what a reader cannot guess (fallbacks, `(+S)`, `inj`, tokenizers, sorts, helper consumers); then signatures, exit codes, decisions and `chg`. Keep unions whole.
12. Order: `#types`, `#walk`, behaviour, `cfg`, `#D`, `chg`. Never end mid-fact.
