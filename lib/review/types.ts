// 型の正本は review/screen_schema.json と review/cross_schema.json。変えるときは両方をそろえる。

export type RuleId =
  | "AI-01" | "AI-02" | "AI-03" | "AI-04"
  | "TX-01" | "TX-02" | "TX-03" | "TX-04" | "TX-05" | "TX-06"
  | "LY-01" | "LY-02" | "LY-03" | "PJ-01";

export type Severity = "high" | "medium" | "low";

export type Finding = {
  rule_id: RuleId;
  severity: Severity;
  /** 本物の値かもしれないなど、作り手の事実確認が必要な指摘 */
  needs_confirmation: boolean;
  /** 画面上の文字列そのまま。配置の問題では空文字 */
  quote: string;
  location: string;
  problem: string;
  suggestion: string;
  suggested_text: string | null;
  /** term_check はサーバーの文字列照合による指摘 */
  source?: "llm" | "term_check";
};

export type ScreenReview = {
  screen_purpose: string;
  findings: Finding[];
  /** 画面の文字の書き起こし。表記ゆれの照合に使う */
  texts: string[];
};

export type Provider = "openai";

export type ScreenReviewResponse = ScreenReview & {
  provider: Provider;
  elapsed_ms: number;
};

export type CrossFinding = {
  concept: string;
  variants: { text: string; screens: string[] }[];
  recommended: string;
  reason: string;
};

export type CrossReview = { cross_findings: CrossFinding[] };

export type ProjectRules = {
  name: string;
  banned_terms: { term: string; reason?: string }[];
  preferred_terms: { use: string; avoid: string[] }[];
  /** 自由記述のルール。AIに渡す */
  notes: string[];
};

export type ApiError = { error: { code: string; message: string } };
