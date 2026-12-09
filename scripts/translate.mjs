export const meta = {
  purpose: "Translate a message written in the handover notation into plain English: a fresh sonnet with no tools gets only the codebook and the message (the translator prompt the notation experiments measured). One model call.",
  params: { message: "the notation message, exactly as written" },
  returns: "{translation, unreadable: [fragments it could not decode], session_id, cost_usd, ms}",
  example: 'await scripts.run("translate", { message: "§store: `G_DATA_DIR`; reindex: scan, then dedup, then atomic write" })',
};

export default async function ({ notation }, { message } = {}) {
  if (!message) throw new Error("translate needs `message`");
  return notation.translate(message);
}
