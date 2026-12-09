export const meta = {
  purpose: "Whether a notation message is ready to send. Pattern checks of the codebook's readability rules (code names outside backticks, `>` for anything but tried-in-order, an arrow standing for a condition, `=` meaning 'is a kind of', `|` under all/any/every without parentheses, the token estimate) cost nothing. With `meaning`, also a round trip: a fresh sonnet translates the message with the codebook alone and a second call compares that with what the sender meant, giving fidelity, errors, whether it passes the bar (fidelity 0.85, at most one error) and every misread claim with its fragment. Two model calls.",
  params: {
    message: "the notation message, exactly as it would be sent",
    meaning: "optional: what the sender means the message to state, in plain English (the gloss); without it only the pattern checks run",
    budget: "optional: the message budget in tokens",
  },
  returns: "{lint: {chars, estimated_tokens, budget, over_budget, findings: [{rule, line, col, text, context, says, fix}], note}, roundtrip: null | {fidelity, errors, passes_bar, misread: [{claim, mark, fragment}], conflicting_additions, translation, unreadable, cost_usd, ms}}",
  example: 'await scripts.run("check", { message, meaning: "The store reads its folder from G_DATA_DIR ...", budget: 400 })',
};

export default async function ({ notation }, { message, meaning, budget } = {}) {
  if (!message) throw new Error("check needs `message`");
  return notation.check(message, { meaning, budget: budget ? Number(budget) : null });
}
