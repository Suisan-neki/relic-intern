import type { MedicalFinding, MedicalSeverity } from "@/lib/medicalAd/types";

export const MEDICAL_SEVERITY_TEXT: Record<MedicalSeverity, string> = { high: "違反の可能性が高い", review: "確認が必要" };

const STYLE: Record<MedicalSeverity, string> = {
  high: "bg-red-50 text-red-700 ring-red-200",
  review: "bg-amber-50 text-amber-800 ring-amber-200",
};

function MedicalItem({ f }: { f: MedicalFinding }) {
  return (
    <li className="rounded-lg border border-slate-200 p-3">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className={`inline-flex items-center rounded px-1.5 py-0.5 text-xs font-medium ring-1 ring-inset ${STYLE[f.severity]}`}>
          {MEDICAL_SEVERITY_TEXT[f.severity]}
        </span>
        <span className="text-xs text-slate-500">
          {f.category} {f.title}
        </span>
      </div>
      <p className="mt-2 break-words text-sm text-slate-700">
        …{f.context.before}
        <mark className="rounded bg-yellow-200 px-0.5 font-medium text-slate-900">{f.context.match}</mark>
        {f.context.after}…
      </p>
      <dl className="mt-2 grid grid-cols-[4.5em_1fr] gap-x-2 gap-y-1 text-sm">
        {f.missing && (
          <>
            <dt className="text-slate-500">不足</dt>
            <dd className="font-medium text-slate-900">{f.missing.join("、")}</dd>
          </>
        )}
        <dt className="text-slate-500">問題</dt>
        <dd className="text-slate-800">{f.message}</dd>
        <dt className="text-slate-500">直し方</dt>
        <dd className="text-slate-800">{f.suggestion}</dd>
        <dt className="text-slate-500">根拠</dt>
        <dd className="text-slate-600">{f.reference}</dd>
      </dl>
    </li>
  );
}

/** 画面1枚分の医療広告ガイドラインの指摘 */
export function MedicalAdFindings({ findings }: { findings: MedicalFinding[] }) {
  return (
    <section className="mt-4 border-t border-slate-200 pt-3" aria-label="医療広告ガイドラインの指摘">
      <h4 className="text-sm font-semibold text-slate-800">医療広告ガイドライン</h4>
      {findings.length === 0 ? (
        <p className="mt-1 text-sm text-slate-700">ガイドラインのルールに当てはまる表現は見つかりませんでした。</p>
      ) : (
        <ul className="mt-2 space-y-2">
          {findings.map((f, i) => (
            <MedicalItem key={`${f.ruleId}-${f.index}-${i}`} f={f} />
          ))}
        </ul>
      )}
    </section>
  );
}
