// 医療広告ガイドラインのルールパックと判定結果の型。ShotReview の Finding（review/ のスキーマが正本）とは別に持つ

export type MedicalSeverity = "high" | "review";

/** 文言そのものが問題になりうるもの（例:「絶対安全」） */
export interface PatternRule {
  kind: "pattern";
  id: string;
  category: string;
  severity: MedicalSeverity;
  title: string;
  patterns: RegExp[];
  /** 一致箇所の前後にこれがあれば指摘しない（誤検知を減らすため） */
  exclude?: RegExp[];
  message: string;
  suggestion: string;
  reference: string;
}

/** ある記載があるのに、併せて書くべき事項がないもの（例: 自由診療なのに費用やリスクの記載がない） */
export interface DisclosureRule {
  kind: "disclosure";
  id: string;
  category: string;
  severity: MedicalSeverity;
  title: string;
  trigger: RegExp[];
  required: { label: string; patterns: RegExp[] }[];
  message: string;
  suggestion: string;
  reference: string;
}

export type MedicalRule = PatternRule | DisclosureRule;

export interface MedicalRulePack {
  id: string;
  name: string;
  /** ルールパック自体の版。ルールを追加・修正したら上げる */
  version: string;
  /** 根拠にしたガイドラインの版 */
  basedOn: { title: string; revision: string; url: string }[];
  disclaimer: string;
  rules: MedicalRule[];
}

export interface MedicalFinding {
  ruleId: string;
  category: string;
  severity: MedicalSeverity;
  title: string;
  /** 一致した文言。記載漏れの指摘では、きっかけになった文言 */
  matched: string;
  /** 正規化後のテキストでの位置 */
  index: number;
  /** 一致箇所の前後 */
  context: { before: string; match: string; after: string };
  /** 記載漏れの指摘で、見つからなかった事項 */
  missing?: string[];
  message: string;
  suggestion: string;
  reference: string;
}

/** 修正案を作る対象の行。表現そのものが問題になるルール（pattern）に当たった行だけ */
export interface FixTarget {
  line: string;
  findings: { ruleId: string; title: string; matched: string; message: string }[];
}

export interface FixSuggestion {
  /** 書き起こし（texts）の1要素をそのまま */
  original: string;
  rewritten: string;
  /** この案で当たらなくなった医療広告のルールの名前。AIっぽい言い回しだけを直した案では空 */
  resolved: string[];
  /** AIっぽい言い回しを直した場合の種類 */
  aiStyle: "metaphor" | "exaggeration" | "vague" | "filler" | "stiff" | null;
  reason: string;
}

/** 言い換えだけでは直せず、書き手に事実を確かめる必要がある行 */
export interface FixNeedsInfo {
  original: string;
  question: string;
}

/** 再検査で表示しなかった案。案の中身は返さず、理由だけを返す */
export interface FixBlocked {
  original: string;
  reason: string;
}

export interface FixResponse {
  suggestions: FixSuggestion[];
  needsInfo: FixNeedsInfo[];
  blocked: FixBlocked[];
}
