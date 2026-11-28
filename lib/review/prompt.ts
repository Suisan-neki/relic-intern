import { readFileSync } from "node:fs";
import path from "node:path";
import screenSchema from "@/review/screen_schema.json";
import crossSchema from "@/review/cross_schema.json";
import { RULES } from "./rules";
import type { ProjectRules } from "./types";

// review/ の正本を読む。Vercel では next.config.ts の outputFileTracingIncludes で同梱する。
const REVIEW_DIR = path.join(process.cwd(), "review");
const read = (name: string) => readFileSync(path.join(REVIEW_DIR, name), "utf8");

let cache: { screen: string; cross: string } | null = null;
function templates() {
  cache ??= { screen: read("screen_prompt.md"), cross: read("cross_prompt.md").trim() };
  return cache;
}

export const SCREEN_SCHEMA = screenSchema as Record<string, unknown>;
export const CROSS_SCHEMA = crossSchema as Record<string, unknown>;
export const SCREEN_USER_TEXT = "この画面を点検してください。";

/** 点検ルール一覧（例文はプロンプトに入れない。設計書 7.1） */
export function rulesText(): string {
  return RULES.filter((r) => r.id !== "PJ-01")
    .map((r) => `- ${r.id} ${r.title}: ${r.detail}`)
    .join("\n");
}

/** 自由記述のルールだけを AI に渡す。使わない言葉と統一表記は termCheck で照合する */
export function projectNotesText(pr?: ProjectRules | null): string {
  const notes = (pr?.notes ?? []).map((n) => n.trim()).filter(Boolean);
  if (notes.length === 0) return "なし";
  return [...notes.map((n) => `- ${n}`), "これらに反する箇所は rule_id を PJ-01 として指摘する。"].join("\n");
}

export function screenInstructions(pr?: ProjectRules | null): string {
  return templates().screen.replace("{{RULES}}", rulesText()).replace("{{PROJECT_RULES}}", projectNotesText(pr));
}

export function crossInstructions(): string {
  return templates().cross;
}

export function crossInput(screens: { name: string; texts: string[] }[]): string {
  return screens.map((s) => `## 画面: ${s.name}\n` + s.texts.map((t) => `- ${t}`).join("\n")).join("\n\n");
}
