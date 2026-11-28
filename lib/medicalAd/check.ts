// ルールパックでテキストを判定するエンジン
// AIを使わないので、同じテキストとルールパックなら必ず同じ結果になる

import type { DisclosureRule, MedicalFinding, PatternRule, MedicalRulePack } from "./types.ts";

const CONTEXT_CHARS = 20;
/** exclude を確認する範囲（一致箇所の前後の文字数） */
const EXCLUDE_WINDOW = 6;

/** 全角英数字・記号を半角にそろえる。「１００％」「№１」も判定できるようにするため */
export function normalize(text: string): string {
  return text.normalize("NFKC");
}

function contextOf(text: string, index: number, length: number) {
  return {
    before: text.slice(Math.max(0, index - CONTEXT_CHARS), index),
    match: text.slice(index, index + length),
    after: text.slice(index + length, index + length + CONTEXT_CHARS),
  };
}

function globalize(re: RegExp): RegExp {
  return re.flags.includes("g") ? new RegExp(re.source, re.flags) : new RegExp(re.source, re.flags + "g");
}

function checkPattern(text: string, rule: PatternRule): MedicalFinding[] {
  const hits: { index: number; length: number }[] = [];
  for (const pattern of rule.patterns) {
    for (const m of text.matchAll(globalize(pattern))) {
      if (m[0].length === 0 || m.index === undefined) continue;
      const window = text.slice(Math.max(0, m.index - EXCLUDE_WINDOW), m.index + m[0].length + EXCLUDE_WINDOW);
      if (rule.exclude?.some((ex) => ex.test(window))) continue;
      hits.push({ index: m.index, length: m[0].length });
    }
  }
  // 同じルールの中で重なる一致は、先に始まるものを残す
  hits.sort((a, b) => a.index - b.index || b.length - a.length);
  const kept: typeof hits = [];
  for (const h of hits) {
    const last = kept.at(-1);
    if (last && h.index < last.index + last.length) continue;
    kept.push(h);
  }
  return kept.map((h) => ({
    ruleId: rule.id,
    category: rule.category,
    severity: rule.severity,
    title: rule.title,
    matched: text.slice(h.index, h.index + h.length),
    index: h.index,
    context: contextOf(text, h.index, h.length),
    message: rule.message,
    suggestion: rule.suggestion,
    reference: rule.reference,
  }));
}

function checkDisclosure(text: string, rule: DisclosureRule): MedicalFinding[] {
  let first: RegExpMatchArray | undefined;
  for (const pattern of rule.trigger) {
    const m = text.match(new RegExp(pattern.source, pattern.flags.replace("g", "")));
    if (m && m.index !== undefined && (!first || m.index < (first.index ?? Infinity))) first = m;
  }
  if (!first || first.index === undefined) return [];

  // ガイドラインはリンク先への掲載を認めていないため、同じ画面の中にあるかを確認する
  const missing = rule.required.filter((req) => !req.patterns.some((p) => p.test(text))).map((req) => req.label);
  if (missing.length === 0) return [];

  return [
    {
      ruleId: rule.id,
      category: rule.category,
      severity: rule.severity,
      title: rule.title,
      matched: first[0],
      index: first.index,
      context: contextOf(text, first.index, first[0].length),
      missing,
      message: rule.message,
      suggestion: rule.suggestion,
      reference: rule.reference,
    },
  ];
}

export function check(rawText: string, pack: MedicalRulePack): MedicalFinding[] {
  const text = normalize(rawText);
  const findings = pack.rules.flatMap((rule) =>
    rule.kind === "pattern" ? checkPattern(text, rule) : checkDisclosure(text, rule),
  );
  return findings.sort((a, b) => a.index - b.index || a.ruleId.localeCompare(b.ruleId));
}

/**
 * ShotReview の書き起こし（texts。画面の文字を上から順に1要素ずつ）を判定する。
 * 自由診療の費用やリスクのように「同じ画面にあるか」を見るルールがあるので、画面単位でつなげて判定する。
 */
export function checkTexts(texts: string[], pack: MedicalRulePack): MedicalFinding[] {
  return check(texts.join("\n"), pack);
}
