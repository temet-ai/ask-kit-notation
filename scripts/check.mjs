export const meta = {
  purpose: "Whether a notation message is ready to send. Pattern checks of the codebook's rules cost nothing: code names outside backticks, a chain of `>` (which only compares), an arrow standing for a condition, `=` meaning 'is a kind of', `|` under all/any/every without parentheses, and `chg` lines whose sites give no file, are not code, or whose changed type is not a code name; plus the token estimate. With `repo` (and `commit`, HEAD by default; `path` for a subfolder), the sender-side code check, no model call: names, quoted literals, constants, exit codes, files and `chg` sites against the repository at that commit, with where each name is (bindings, for the sender only). With `source` (the message this one rewrites or relays) or `requirements` (a list), every requirement the message dropped, no model call. With `meaning`, the round trip: a fresh sonnet translates the message with the codebook alone and a second call compares that with what the sender meant (two model calls).",
  params: {
    message: "the notation message, exactly as it would be sent",
    meaning: "optional: what the sender means the message to state, in plain English (the gloss); runs the round trip",
    budget: "optional: the message budget in tokens",
    repo: "optional: path of the git repository the message describes; runs the code check",
    commit: "optional: the commit the sender read (default HEAD)",
    path: "optional: a folder inside the repository to check against",
    source: "optional: the message this one rewrites or relays; lists the requirements it dropped",
    requirements: "optional: an explicit list of requirements (strings) to look for instead of those found in `source`",
  },
  returns: "{lint: {chars, estimated_tokens, budget, over_budget, findings: [{rule, line, col, text, context, says, fix}], note}, code: null | {commit, checked, findings: [{rule, line, text, says, fix, at}], unchecked: [{line, text, says}], bindings}, dropped: null | {items, kept, missing: [{line, tag, text, share, missing_anchors}], weakened}, roundtrip: null | {fidelity, errors, passes_bar, misread, conflicting_additions, translation, unreadable, cost_usd, ms}}",
  example: 'await scripts.run("check", { message, repo: "/path/to/repo", commit: "e35a5c9", source: briefIGot, meaning: "The store reads its folder from G_DATA_DIR ...", budget: 400 })',
};

export default async function ({ notation }, { message, meaning, budget, repo, commit, path, source, requirements } = {}) {
  if (!message) throw new Error("check needs `message`");
  return notation.check(message, {
    meaning, budget: budget ? Number(budget) : null, repo, commit, path, source,
    requirements: typeof requirements === "string" ? requirements.split("\n").filter((x) => x.trim()) : requirements,
  });
}
