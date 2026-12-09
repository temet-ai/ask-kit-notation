/** A rule the script found broken in a message. */
interface Finding {
  rule: "bare-code-name" | "gt-meaning" | "arrow-condition" | "equals-meaning" | "scope-of-or"
    | "chg-subject-not-code" | "chg-site-not-code" | "chg-site-unplaced";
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
  /** (same + half of partial) / claims; the bar is 0.85 */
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

/** The sender-side check of a message against the code at one commit. No model call. */
interface CodeCheck {
  repo: string;
  /** the commit read, as a full sha */
  commit: string;
  path: string | null;
  files: number;
  checked: { names: number; literals: number; constants: number; exits: number; locations: number; numbers: number; chg_sites: number };
  findings: {
    rule: "unknown-name" | "not-in-repo" | "literal-not-found" | "value-mismatch" | "exit-not-found" | "no-such-file"
      | "no-such-line" | "not-in-file" | "signature-mismatch" | "return-not-found"
      | "chg-site-unknown" | "chg-site-not-code" | "chg-site-fallback" | "chg-site-compare" | "chg-site-unrelated";
    line: number;
    text: string;
    says: string;
    fix: string;
    /** the path:line the finding relied on */
    at?: string;
  }[];
  /** chg sites the check could not settle (a changed thing with no type, a site that only produces the type's values) */
  unchecked: { line: number; text: string; says: string }[];
  /** name -> path:line where it is defined or first used; for the sender, never for the message */
  bindings: Record<string, string>;
  note: string;
}

/** The requirements a rewrite or relay dropped. No model call. */
interface Dropped {
  items: number;
  kept: number;
  /** a requirement whose exact anchors (paths, names, numbers, quotes) the rewrite lacks, or most of whose words */
  missing: { line: number | null; index?: number; tag: string | null; text: string; share: number; missing_anchors: string[] }[];
  /** a requirement the rewrite carries less of than 0.7 of its weight */
  weakened: { line: number | null; index?: number; tag: string | null; text: string; share: number; missing_anchors: string[] }[];
  note: string;
}

declare const notation: {
  /** The codebook text, read fresh from the handover-notation skill. */
  codebook(): string;
  codebookPath(): string;
  /** The readability rules a pattern can check. No model call. */
  lint(message: string, opts?: { budget?: number }): Lint;
  /** A fresh sonnet translates the message into plain English with the codebook alone. One model call. */
  translate(message: string): Translation;
  /** translate(), then a second call compares the translation with what the sender meant. Two model calls. */
  roundtrip(message: string, meaning: string): RoundTrip;
  /** Names, values, files and chg sites against the repository at `commit` (default HEAD). No model call. */
  verify(message: string, opts: { repo: string; commit?: string; path?: string }): CodeCheck;
  /** The requirements of `source` (or of `requirements`) that `rewrite` dropped. No model call. */
  dropped(source: string | null, rewrite: string, opts?: { requirements?: string[] }): Dropped;
  /** lint(); verify() when `repo` is given; dropped() when `source` or `requirements` is; roundtrip() when `meaning` is. */
  check(message: string, opts?: { meaning?: string; budget?: number; repo?: string; commit?: string; path?: string; source?: string; requirements?: string[] }):
    { lint: Lint; code: CodeCheck | null; dropped: Dropped | null; roundtrip: RoundTrip | null };
};
