# ask-kit-notation

An [ask-kit](https://github.com/temet-ai/ask-kit) kit for the session notation: the compact, tagged form Claude
sessions and agents use for messages to each other (briefs, mail, handoffs, status, findings, reviews, questions and
answers, lessons, notes and descriptions of code).

What `ask` answers with it (`about: "notation"`):

- **What a message in the notation says**, in plain English: a fresh sonnet translates it with the codebook alone.
- **Whether a message is ready to send**: pattern checks of the codebook's readability rules (no model call), and with
  the sender's plain-English meaning a round trip that lists every misread claim with its message fragment.
- **What a symbol, tag or rule of the codebook means.**

It changes nothing. Translation and the round trip run `claude -p` (sonnet, no tools, no hooks, no MCP servers).

The codebook is `skill/handover-notation/references/codebook.md`, and `skill/handover-notation/SKILL.md` tells a
session how to read, write and translate the notation. Its aim is accurate, unambiguous communication between sessions:
each item's kind, certainty, source and order is explicit. On real session mail, notes, work-thread entries and briefs
rewritten in it by a fresh sonnet with the codebook alone, the round trip read back 0.97 to 1.0 of the sender's claims
with no contradictions (six messages from mike's capture, 9 Dec 2026).

Files: `ask-kit.toml` (manifest), `notation.mjs` (lint, translate, roundtrip, check), `cli.mjs` (lint and codebook
from the shell), `prompts/` (translate and compare), `scripts/`, `bench/questions.json`, `test/` (`node --test test/`).

Install on this machine: `ask-kit kit link /path/to/neuralese-research/kit/ask-kit-notation` (the kit
lives in the neuralese-research repository; `/path/to/ask-kit-notation` links to it). The skill:
`~/.claude/skills/handover-notation` links to `skill/handover-notation` on omit and is a copy on the Mac and infra.
