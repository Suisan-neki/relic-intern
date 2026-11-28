import type { Finding, ProjectRules } from "./types";

/**
 * 書き起こし（texts）に対して、使わない言葉と統一する表記を文字列照合する。AI は使わない。
 * 仕様は eval/review.py の check_terms と同じ。部分一致なので「ユーザー」は「テストユーザー」にも当たる。
 */
export function checkTerms(texts: string[], pr?: ProjectRules | null): Finding[] {
  const out: Finding[] = [];
  if (!pr) return out;
  for (const t of pr.banned_terms ?? []) {
    const term = t.term.trim();
    if (!term) continue;
    const hits = texts.filter((x) => x.includes(term));
    if (hits.length === 0) continue;
    out.push({
      rule_id: "PJ-01",
      severity: "medium",
      needs_confirmation: false,
      quote: hits[0],
      location: `${hits.length}か所: ` + hits.slice(0, 5).join(" / "),
      problem: `プロジェクトのルールで使わないと決めた「${term}」が使われています。` + (t.reason ? `（理由: ${t.reason}）` : ""),
      suggestion: `「${term}」を使わない表現に書き換えます。`,
      suggested_text: null,
      source: "term_check",
    });
  }
  for (const t of pr.preferred_terms ?? []) {
    const use = t.use.trim();
    if (!use) continue;
    for (const raw of t.avoid ?? []) {
      const avoid = raw.trim();
      if (!avoid) continue;
      const hits = texts.filter((x) => x.includes(avoid) && !x.replaceAll(avoid, "").includes(use));
      if (hits.length === 0) continue;
      out.push({
        rule_id: "PJ-01",
        severity: "low",
        needs_confirmation: false,
        quote: hits[0],
        location: `${hits.length}か所: ` + hits.slice(0, 5).join(" / "),
        problem: `表記を「${use}」に統一するルールですが、「${avoid}」が使われています。`,
        suggestion: `「${avoid}」を「${use}」に置き換えます。`,
        suggested_text: hits[0].replaceAll(avoid, use),
        source: "term_check",
      });
    }
  }
  return out;
}
