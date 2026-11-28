// 医療広告ガイドラインの修正案の対象を選び、AIが返した案を検証・再検査する。AIは使わない。
// Node のテストランナーから直接読めるよう、拡張子つきで import する
import { checkTerms } from "../review/termCheck.ts";
import type { ProjectRules } from "../review/types.ts";
import { check, checkTexts } from "./check.ts";
import { medicalAdRulePack as pack } from "./rules.ts";
import { AI_STYLES } from "./fixPrompt.ts";
import type { FixBlocked, FixNeedsInfo, FixResponse, FixSuggestion, FixTarget } from "./types.ts";

const PATTERN_RULE_IDS = new Set(pack.rules.filter((r) => r.kind === "pattern").map((r) => r.id));
const TITLE = new Map(pack.rules.map((r) => [r.id, r.title]));

/** 1行の中だけで判定できる、表現そのもののルール（pattern）の指摘 */
function lineFindings(line: string) {
  return check(line, pack).filter((f) => PATTERN_RULE_IDS.has(f.ruleId));
}

/**
 * 修正案を作る対象の行を選ぶ。記載漏れのルール（自由診療の費用やリスクなど）は、
 * 事実を書き足さないと直せないので対象にしない（AIに費用やリスクを作らせないため）
 */
export function fixTargets(texts: string[]): FixTarget[] {
  return [...new Set(texts)]
    .map((line) => ({
      line,
      findings: lineFindings(line).map((f) => ({ ruleId: f.ruleId, title: f.title, matched: f.matched, message: f.message })),
    }))
    .filter((t) => t.findings.length > 0);
}

type RawFix = { original: string; rewritten: string; needs_info: string; ai_style: string; reason: string };
const AI_STYLE_SET = new Set<string>(AI_STYLES);

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const isStr = (v: unknown): v is string => typeof v === "string";

/** AIの出力の形を確かめる。形が崩れていれば null */
export function parseFixes(raw: unknown): RawFix[] | null {
  let v = raw;
  if (isStr(v)) {
    try {
      v = JSON.parse(v);
    } catch {
      return null;
    }
  }
  if (!isObj(v) || !Array.isArray(v.fixes)) return null;
  const out: RawFix[] = [];
  for (const f of v.fixes) {
    if (!isObj(f) || !isStr(f.original) || !isStr(f.rewritten) || !isStr(f.needs_info) || !isStr(f.reason)) return null;
    const style = isStr(f.ai_style) && AI_STYLE_SET.has(f.ai_style) ? f.ai_style : "none";
    out.push({ original: f.original, rewritten: f.rewritten.trim(), needs_info: f.needs_info.trim(), ai_style: style, reason: f.reason });
  }
  return out;
}

function countByRule(texts: string[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const f of checkTexts(texts, pack)) m.set(f.ruleId, (m.get(f.ruleId) ?? 0) + 1);
  return m;
}

/**
 * AIの案を絞り込む。対象は、医療広告のルールに当たった行と、AIっぽい言い回しを直した行。
 * - 画面の文言をそのまま引用していない案、重複、ルールに当たっておらずAIっぽさも直していない案は捨てる
 * - 言い換えた行に、まだ表現のルールの指摘が残る案は表示しない
 * - 画面全体でその行を差し替えたときに、どれかのルールの指摘が増える案は表示しない
 * - プロジェクトの「使わない言葉」「統一する表記」に、元の行より多く当たる案は表示しない
 */
export function filterFixes(raw: RawFix[], texts: string[], targets: FixTarget[], projectRules: ProjectRules | null): FixResponse {
  const targetLines = new Map(targets.map((t) => [t.line, t]));
  const inputs = new Set(texts);
  const seen = new Set<string>();
  const suggestions: FixSuggestion[] = [];
  const needsInfo: FixNeedsInfo[] = [];
  const blocked: FixBlocked[] = [];
  const base = countByRule(texts);

  for (const f of raw) {
    const target = targetLines.get(f.original);
    const aiStyle = f.ai_style === "none" ? null : (f.ai_style as FixSuggestion["aiStyle"]);
    if (!inputs.has(f.original) || seen.has(f.original)) continue;
    if (!target && !aiStyle) continue;
    seen.add(f.original);

    if (!f.rewritten) {
      // 確かめてほしい点は、医療広告のルールに当たった行だけ
      if (target && f.needs_info) needsInfo.push({ original: f.original, question: f.needs_info });
      continue;
    }
    if (f.rewritten === f.original) continue;

    const remaining = lineFindings(f.rewritten);
    if (remaining.length) {
      const titles = [...new Set(remaining.map((r) => r.title))];
      blocked.push({ original: f.original, reason: `言い換えた案にも、ルール（${titles.join("、")}）に当たる表現が残るため表示していません。` });
      continue;
    }
    const after = countByRule(texts.map((t) => (t === f.original ? f.rewritten : t)));
    const added = [...after].filter(([id, n]) => n > (base.get(id) ?? 0)).map(([id]) => TITLE.get(id) ?? id);
    if (added.length) {
      blocked.push({ original: f.original, reason: `言い換えると、画面全体でルール（${added.join("、")}）の指摘が増えるため表示していません。` });
      continue;
    }
    if (checkTerms([f.rewritten], projectRules).length > checkTerms([f.original], projectRules).length) {
      blocked.push({ original: f.original, reason: "言い換えた案に、プロジェクトのルールで使わないと決めた言葉か、統一前の表記が入るため表示していません。" });
      continue;
    }
    suggestions.push({
      original: f.original,
      rewritten: f.rewritten,
      resolved: target ? [...new Set(target.findings.map((x) => x.title))] : [],
      aiStyle,
      reason: f.reason,
    });
  }
  return { suggestions, needsInfo, blocked };
}
