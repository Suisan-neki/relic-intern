// ルールパックと判定結果の型定義

export type Severity = "high" | "review";

/** 文言そのものが問題になりうるもの（例:「絶対安全」） */
export interface PatternRule {
  kind: "pattern";
  id: string;
  category: string;
  severity: Severity;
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
  severity: Severity;
  title: string;
  trigger: RegExp[];
  required: { label: string; patterns: RegExp[] }[];
  message: string;
  suggestion: string;
  reference: string;
}

export type Rule = PatternRule | DisclosureRule;

export interface RulePack {
  id: string;
  name: string;
  /** ルールパック自体の版。ルールを追加・修正したら上げる */
  version: string;
  /** 根拠にしたガイドラインの版 */
  basedOn: { title: string; revision: string; url: string }[];
  disclaimer: string;
  rules: Rule[];
}

export interface Finding {
  ruleId: string;
  category: string;
  severity: Severity;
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
