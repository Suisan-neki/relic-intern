import rulesJson from "@/review/rules.json";
import type { RuleId } from "./types";

export type Rule = { id: RuleId; category: string; title: string; detail: string; examples: string[] };

export const RULES = rulesJson.rules as Rule[];
export const RULE_BY_ID = Object.fromEntries(RULES.map((r) => [r.id, r])) as Record<RuleId, Rule>;

export const CATEGORIES = [
  { id: "AI", label: "AIの残り文言" },
  { id: "TX", label: "文言" },
  { id: "LY", label: "配置" },
  { id: "PJ", label: "プロジェクトのルール" },
] as const;

export type CategoryId = (typeof CATEGORIES)[number]["id"];

export function categoryOf(ruleId: RuleId): CategoryId {
  return ruleId.slice(0, 2) as CategoryId;
}
