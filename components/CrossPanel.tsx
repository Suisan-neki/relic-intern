import type { CrossFinding } from "@/lib/review/types";

export type CrossState =
  | { status: "idle" }
  | { status: "running" }
  | { status: "done"; findings: CrossFinding[] }
  | { status: "error"; message: string };

export function CrossPanel({ state, onRetry }: { state: CrossState; onRetry: () => void }) {
  if (state.status === "idle") return null;
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4" aria-live="polite">
      <h2 className="font-semibold text-slate-900">画面をまたいだ表記ゆれ</h2>
      {state.status === "running" && <p className="mt-2 text-sm text-slate-600">すべての画面の文言を見比べています…</p>}
      {state.status === "error" && (
        <div className="mt-2 rounded-md bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">
          <p>{state.message}</p>
          <button type="button" className="mt-2 rounded-md bg-white px-2.5 py-1 font-medium ring-1 ring-red-200 hover:bg-red-100" onClick={onRetry}>
            再試行
          </button>
        </div>
      )}
      {state.status === "done" &&
        (state.findings.length === 0 ? (
          <p className="mt-2 text-sm text-slate-700">画面をまたいだ表記ゆれは見つかりませんでした。</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {state.findings.map((c, i) => (
              <li key={`${c.concept}-${i}`} className="rounded-lg border border-slate-200 p-3 text-sm">
                <p className="font-medium text-slate-900">{c.concept}</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {c.variants.map((v) => (
                    <span key={v.text} className="rounded-md bg-slate-100 px-2 py-1 text-slate-800">
                      「{v.text}」<span className="text-xs text-slate-500">{v.screens.join("、")}</span>
                    </span>
                  ))}
                </div>
                <p className="mt-2 text-slate-800">
                  「<strong className="text-emerald-800">{c.recommended}</strong>」に統一する
                  <span className="text-slate-500">（{c.reason}）</span>
                </p>
              </li>
            ))}
          </ul>
        ))}
    </section>
  );
}
