import type { MedicalFinding, MedicalSeverity } from "@/lib/medicalAd/types";

export const MEDICAL_SEVERITY_TEXT: Record<MedicalSeverity, string> = { high: "違反の可能性が高い", review: "確認が必要" };

const STYLE: Record<MedicalSeverity, string> = {
  high: "bg-red-50 text-red-700 ring-red-200",
  review: "bg-amber-50 text-amber-800 ring-amber-200",
};

/** 同じルールの指摘を1件にまとめ、当たった語句を並べる */
function groupByRule(findings: MedicalFinding[]) {
  const groups = new Map<string, { first: MedicalFinding; matched: string[]; missing: string[] }>();
  for (const f of findings) {
    const g = groups.get(f.ruleId);
    if (!g) {
      groups.set(f.ruleId, { first: f, matched: [f.matched], missing: f.missing ?? [] });
    } else if (!g.matched.includes(f.matched)) {
      g.matched.push(f.matched);
    }
  }
  // 違反の可能性が高いものを先に並べる
  return [...groups.values()].sort((a, b) => Number(a.first.severity !== "high") - Number(b.first.severity !== "high"));
}

/** 画面1枚分の医療広告ガイドラインの指摘 */
export function MedicalAdFindings({ findings }: { findings: MedicalFinding[] }) {
  const groups = groupByRule(findings);
  return (
    <section aria-label="医療広告ガイドラインの指摘">
      <h4 className="font-semibold text-slate-900">医療広告ガイドラインの指摘</h4>
      {groups.length === 0 ? (
        <p className="mt-1 text-sm text-slate-700">ガイドラインのルールに当てはまる表現は見つかりませんでした。</p>
      ) : (
        <ul className="mt-2 divide-y divide-slate-100 rounded-lg border border-slate-200">
          {groups.map(({ first: f, matched, missing }) => (
            <li key={f.ruleId} className="px-3 py-2.5 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <span className={`rounded px-1.5 py-0.5 text-xs font-medium ring-1 ring-inset ${STYLE[f.severity]}`}>
                  {MEDICAL_SEVERITY_TEXT[f.severity]}
                </span>
                <span className="font-medium text-slate-900">{f.title}</span>
              </div>
              <p className="mt-1.5 flex flex-wrap gap-1.5">
                {missing.length > 0 && <span className="text-slate-500">「{matched[0]}」に対して不足:</span>}
                {(missing.length > 0 ? missing : matched).map((m) => (
                  <mark key={m} className="rounded bg-yellow-100 px-1.5 text-slate-900">
                    {m}
                  </mark>
                ))}
              </p>
              <p className="mt-1.5 text-slate-700">{f.suggestion}</p>
              <p className="mt-1 text-xs text-slate-500">
                {f.message} 根拠: {f.reference}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
