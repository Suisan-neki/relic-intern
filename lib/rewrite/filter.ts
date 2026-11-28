// AIが返した書き直し案を検証し、ルールで再検査する。AIは使わない。
// Node のテストランナーから直接読めるよう、拡張子つきで import する
import { checkTexts } from "../medicalAd/check.ts";
import { medicalAdRulePack } from "../medicalAd/rules.ts";
import { checkTerms } from "../review/termCheck.ts";
import type { ProjectRules } from "../review/types.ts";
import type { BlockedRewrite, RewriteCategory, RewriteResponse, RewriteSuggestion } from "./types.ts";

const CATEGORIES = new Set<RewriteCategory>(["metaphor", "exaggeration", "vague", "filler", "stiff"]);
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const isStr = (v: unknown): v is string => typeof v === "string";

/** AIの出力の形を確かめる。形が崩れていれば null */
export function parseSuggestions(raw: unknown): RewriteSuggestion[] | null {
  let v = raw;
  if (isStr(v)) {
    try {
      v = JSON.parse(v);
    } catch {
      return null;
    }
  }
  if (!isObj(v) || !Array.isArray(v.suggestions)) return null;
  const out: RewriteSuggestion[] = [];
  for (const s of v.suggestions) {
    if (!isObj(s) || !isStr(s.original) || !isStr(s.rewritten) || !isStr(s.reason) || !CATEGORIES.has(s.category as RewriteCategory)) return null;
    out.push({ original: s.original, rewritten: s.rewritten.trim(), category: s.category as RewriteCategory, reason: s.reason });
  }
  return out;
}

function countByRule(texts: string[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const f of checkTexts(texts, medicalAdRulePack)) m.set(f.ruleId, (m.get(f.ruleId) ?? 0) + 1);
  return m;
}

/**
 * 書き直し案を絞り込む。
 * - 入力の文言をそのまま引用していない案、書き直していない案、重複した案は捨てる
 * - プロジェクトの「使わない言葉」「統一する表記」に、元の文言より多く当たる案は表示しない
 * - 医療広告のチェックがオンなら、画面全体でその行を差し替えたときに、ガイドラインのルールに新しく当たる案は表示しない
 */
export function filterSuggestions(
  suggestions: RewriteSuggestion[],
  texts: string[],
  opts: { projectRules: ProjectRules | null; medicalAd: boolean },
): RewriteResponse {
  const inputs = new Set(texts);
  const seen = new Set<string>();
  const kept: RewriteSuggestion[] = [];
  const blocked: BlockedRewrite[] = [];
  const baseMedical = opts.medicalAd ? countByRule(texts) : null;

  for (const s of suggestions) {
    if (!inputs.has(s.original) || seen.has(s.original)) continue;
    if (!s.rewritten || s.rewritten === s.original) continue;
    seen.add(s.original);

    if (checkTerms([s.rewritten], opts.projectRules).length > checkTerms([s.original], opts.projectRules).length) {
      blocked.push({ original: s.original, reason: "書き直し案に、プロジェクトのルールで使わないと決めた言葉か、統一前の表記が入るため表示していません。" });
      continue;
    }

    if (baseMedical) {
      const replaced = texts.map((t) => (t === s.original ? s.rewritten : t));
      const after = countByRule(replaced);
      const added = [...after].filter(([id, n]) => n > (baseMedical.get(id) ?? 0)).map(([id]) => id);
      if (added.length) {
        const titles = medicalAdRulePack.rules.filter((r) => added.includes(r.id)).map((r) => r.title);
        blocked.push({ original: s.original, reason: `書き直し案が医療広告ガイドラインのルール（${titles.join("、")}）に当たるため表示していません。` });
        continue;
      }
    }
    kept.push(s);
  }
  return { suggestions: kept, blocked };
}
