/** A rule the script found broken in a message. */
interface Finding {
  rule: "bare-code-name" | "gt-meaning" | "arrow-condition" | "equals-meaning" | "scope-of-or";
  line: number;
  col: number;
  /** the exact text that broke the rule */
  text: string;
  /** the text around it */
  context: string;
  says: string;
  fix: string;
}

interface Lint {
  chars: number;
  /** characters / 2.1, the notation's measured rate */
  estimated_tokens: number;
  budget: number | null;
  over_budget: boolean | null;
  findings: Finding[];
  note: string;
}

interface Translation {
  translation: string;
  /** fragments the translator could not decode with the codebook */
  unreadable: string[];
  session_id: string;
  cost_usd: number;
  ms: number;
}

interface RoundTrip {
  /** (same + half of partial) / claims; the experiments' bar is 0.85 */
  fidelity: number;
  /** contradicted claims plus conflicting additions; the bar is at most 1 */
  errors: number;
  passes_bar: boolean;
  /** the sender's claims the translation did not state the same, each with the message fragment it came from */
  misread: { claim: string; mark: "partial" | "missing" | "contradicted"; fragment?: string }[];
  conflicting_additions: { statement: string; conflicts: true }[];
  translation: string;
  unreadable: string[];
  cost_usd: number;
  ms: number;
}

declare const notation: {
  /** The codebook text, read fresh from the handover-notation skill. */
  codebook(): string;
  codebookPath(): string;
  /** The readability rules a pattern can check. No model call. */
  lint(message: string, opts?: { budget?: number }): Lint;
  /** A fresh sonnet translates the message into plain English with the codebook alone (the experiments' translator prompt). One model call. */
  translate(message: string): Translation;
  /** translate(), then a second call compares the translation with what the sender meant. Two model calls. */
  roundtrip(message: string, meaning: string): RoundTrip;
  /** lint(), plus roundtrip() when `meaning` is given. */
  check(message: string, opts?: { meaning?: string; budget?: number }): { lint: Lint; roundtrip: RoundTrip | null };
};
