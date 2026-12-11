# Recipe: notation

## What it answers

What an agent message in the session notation means, how the codebook's symbols work, whether a message follows its readability rules, whether named code supports its claims, and which requirements a rewrite dropped. A round trip compares a fresh translation with the sender's intended meaning.

## What it needs

Ask-kit 0.9.0 or newer and Node.js. Repository verification uses Git. Translation and round trips use a signed-in Claude Code CLI; the default model is Sonnet. `NOTATION_CODEBOOK` can select another codebook and `NOTATION_MODEL` another model.

## What it reads and runs

The kit reads its codebook and prompt templates, the message supplied by the caller, optional source requirements, and source files from the requested Git repository and commit. `repo.mjs` retrieves Git objects without changing the checkout. It has no write or messaging actions.

Translation runs `claude -p` with tools, hooks and MCP servers disabled. A round trip makes one translation call and one comparison call. The message and codebook go to Claude; comparison also receives the intended meaning. Lint, repository verification and dropped-requirement checks make no model calls.

## Implementation

`ask-kit.toml` registers the `notation` module, its settings, API declarations, instructions, scripts and benchmark questions. `notation.mjs` exports `make()` and coordinates codebook reads, lint, translation, comparison and the combined check. `verify.mjs` parses change-impact lines and checks code claims using `repo.mjs`; `dropped.mjs` compares the source's anchors with a rewrite.

`api.d.ts` describes the results. `scripts/check.mjs` and `scripts/translate.mjs` expose common requests. `cli.mjs` provides offline `codebook`, `lint`, `verify` and `dropped` commands. The two model prompts are in `prompts/`. The skill and language rules are in `skill/handover-notation/`.

## Verification

Run `npm test` for the offline unit tests. They use self-contained source and message fixtures. The benchmark questions in `bench/questions.json` include model requests; run those only when a model benchmark is explicitly requested. Private experiment data is not included.
