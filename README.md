# ask-kit-notation

An [ask-kit](https://github.com/temet-ai/ask-kit) kit for the compact handover notation from the notation experiments
(mike-artifacts, `2026-12-08/research_notes/Neuralese uses for mike/notation_experiment.md`).

What `ask` answers with it (`about: "notation"`):

- **What a notation message says**, in plain English: a fresh sonnet translates it with the codebook alone (the
  translator prompt the experiments measured, fidelity 0.89 to 0.91).
- **Whether a message is ready to send**: pattern checks of the codebook's readability rules (no model call), and with
  the sender's plain-English meaning a round trip that lists every misread claim with its message fragment.
- **What a symbol or rule of the codebook means.**

It changes nothing. Translation and the round trip run `claude -p` (sonnet, no tools, no hooks, no MCP servers).

The codebook is `skill/handover-notation/references/codebook.md`; `skill/handover-notation/SKILL.md` is a reading
reference. The skill is not installed into `~/.claude/skills`: in experiment 5 plain prose handed over more than the
notation at the same budget (prose won 18 of 24 items), so sessions should not be steered toward writing it.

Files: `ask-kit.toml` (manifest), `notation.mjs` (lint, translate, roundtrip, check), `cli.mjs` (lint and codebook
from the shell), `prompts/` (translate and compare, also used word for word by the experiment-5 driver), `scripts/`,
`bench/questions.json`, `test/` (`node --test test/`).

Install on this machine: `ask-kit kit link /path/to/neuralese-research/kit/ask-kit-notation` (the kit lives in the neuralese-research repository; `/path/to/ask-kit-notation` links to it).
