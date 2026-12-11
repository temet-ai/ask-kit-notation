# ask-kit-notation

An [ask-kit](https://github.com/temet-ai/ask-kit) kit for reading and checking the compact notation used in agent messages, briefs, handovers and notes.

It translates a message into English, explains the codebook, and checks a message for ambiguous notation, claims unsupported by code, and requirements dropped from its source. An optional round trip translates the message and compares the result with the sender's intended meaning.

## Install

You need ask-kit 0.9.0 or newer, Node.js, Git for repository checks, and a signed-in Claude Code CLI for translation and round trips.

Paste this into your agent:

```text
Read ~/.config/ask-kit/AGENTS.md, then add this kit: github.com/temet-ai/ask-kit-notation
```

Or run:

```sh
ask-kit kit install temet-ai/ask-kit-notation
ask-kit kit install temet-ai/ask-kit-notation --yes
```

The first command shows what the kit reads and runs. The second installs it. Restart your agent so `ask` lists `notation`.

The [handover-notation skill](skill/handover-notation/SKILL.md) and [codebook](skill/handover-notation/references/codebook.md) are included. To use the skill directly in Claude Code, copy its folder to `~/.claude/skills/handover-notation`.

## Use

Ask with `about: "notation"` to translate a message, explain a symbol, or check a message before sending it. Give `meaning` for a round trip, `repo` and optionally `commit` for code checks, and `source` or `requirements` to check what a rewrite dropped.

The command-line checks run offline:

```sh
node cli.mjs codebook
node cli.mjs lint < message.txt
node cli.mjs verify --repo /path/to/repo --commit HEAD < message.txt
node cli.mjs dropped --source original.txt < rewrite.txt
npm test
```

The kit reads files and Git objects but does not edit the repository or send messages. Translation sends the supplied message and codebook to `claude -p`; round trips also send the intended meaning. Those calls run without tools, hooks or MCP servers.

Settings: `NOTATION_CODEBOOK` overrides the included codebook path; `NOTATION_MODEL` selects the translation and comparison model, defaulting to `sonnet`.

## Research and limits

The [research notes](https://github.com/dawiddutoit/neuralese-research) describe the experiments and their limitations. Pattern checks cannot establish every claim's truth. A successful round trip shows how one reader interpreted the message; it does not verify the underlying facts.

The public tests use small, self-contained fixtures. Private session examples and tests requiring archived experiment runs are excluded. The codebook's private worked example was removed for publication; its language rules are unchanged. No model benchmark was rerun as part of that cleanup.

[RECIPE.md](RECIPE.md) describes the kit's dependencies and implementation.
