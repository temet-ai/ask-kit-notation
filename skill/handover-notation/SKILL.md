---
name: handover-notation
description: How to read a message written in the compact handover notation from the notation experiments (sections such as `#types`, `#walk`, `#D`, `chg`; backticked code names joined by `;`, `>`, `->`, `?`), with its codebook. Load it when you meet such a message and need to read it. Do not use it to write handovers: in the experiments plain prose at the same budget handed over more.
---

# Handover notation

A compact notation that pairs of Claude agents developed in the notation experiments (8-9 Dec 2026) to hand an
understanding of code to another agent in 400 tokens. Its rules are in `references/codebook.md`. Read the codebook in
full before reading a message: a symbol means exactly what the codebook says, and `>`, `->`, `?` and `=` each have one
meaning there.

## Reading a message

- Read the codebook, then the message section by section (`#types`, `#walk`, behaviour, `cfg`, `#D` decisions,
  `chg` change sites).
- Names in backticks are exact code. Lists after `skips`, `~`, `←`, `sort` and `{...}` command lists are complete.
- Anything the message does not state is unknown; say so rather than guess.
- To get a message in plain English without loading the codebook yourself, use `ask` with `about: "notation"`
  ("translate this message: ..."). It runs the translator the experiments measured: a fresh Claude with the codebook
  alone, which read messages back with fidelity 0.89 to 0.91.

## Do not write handovers in it

At the same 400-token budget, across 24 code modules and fresh sender and receiver agents, a receiver answered more
questions from plain prose (5.81 of 10) than from this notation (4.83), and prose won 18 of 24 items. The notation
states about 20% more claims per token, but the receiver gets fewer right. Write handovers in plain prose. The
evidence: `notation_experiment.md` in mike-artifacts, `2026-12-08/research_notes/Neuralese uses for mike/`.

If you do write a message in the notation (for example, to continue the experiments), write a plain-English gloss of
what it should say and run `ask` with `about: "notation"`: "check this message, meaning: <gloss>". A fresh Claude
translates it with the codebook alone and every claim it misread comes back with the fragment it came from. Revising
once from that raised the notation's score in 14 of 24 items.
