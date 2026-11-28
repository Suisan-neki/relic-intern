import type { FixResponse } from "@/lib/medicalAd/types";

export type FixState =
  | { status: "idle" }
  | { status: "running" }
  | { status: "done"; result: FixResponse }
  | { status: "error"; message: string };

/** 画面1枚分の、医療広告ガイドラインに沿った修正案 */
export function MedicalFixPanel({ state, onRun, disabled }: { state: FixState; onRun: () => void; disabled: boolean }) {
  return (
    <section className="mt-4 rounded-lg bg-slate-50 p-3" aria-label="ガイドラインに沿った修正案">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-sm font-semibold text-slate-800">ガイドラインに沿った修正案</h4>
        {state.status !== "running" && (
          <button
            type="button"
            className="rounded-md bg-blue-600 px-3 py-1 text-sm font-medium text-white hover:bg-blue-700 disabled:bg-slate-300"
            onClick={onRun}
            disabled={disabled}
          >
            {state.status === "idle" ? "修正案を出す" : "修正案を作り直す"}
          </button>
        )}
      </div>
      {state.status === "idle" && (
        <p className="mt-1 text-sm text-slate-600">
          「絶対安全」「地域No.1」のような表現の言い換え案を出します。案はもう一度ルールで確かめ、指摘が残る案は出しません。費用やリスクの書き漏れは、事実を書き足す必要があるため案を出しません。
        </p>
      )}
      {state.status === "running" && (
        <p className="mt-1 text-sm text-slate-600" role="status">
          修正案を作っています…
        </p>
      )}
      {state.status === "error" && (
        <p className="mt-1 text-sm text-red-700" role="alert">
          {state.message}
        </p>
      )}
      {state.status === "done" && (
        <>
          {state.result.suggestions.length === 0 && state.result.needsInfo.length === 0 && (
            <p className="mt-1 text-sm text-slate-700">ルールで確かめて出せる修正案はありませんでした。</p>
          )}
          {state.result.suggestions.length > 0 && (
            <ul className="mt-2 space-y-2">
              {state.result.suggestions.map((s) => (
                <li key={s.original} className="rounded-lg border border-slate-200 bg-white p-3 text-sm">
                  <span className="text-xs text-slate-500">解消する指摘: {s.resolved.join("、")}</span>
                  <p className="mt-1 break-words text-slate-500 line-through decoration-slate-400">「{s.original}」</p>
                  <p className="mt-1 break-words font-medium text-emerald-800">「{s.rewritten}」</p>
                  <p className="mt-1 text-slate-700">{s.reason}</p>
                </li>
              ))}
            </ul>
          )}
          {state.result.needsInfo.length > 0 && (
            <div className="mt-3">
              <p className="text-sm font-medium text-slate-800">言い換えだけでは直せないため、確かめてほしい点</p>
              <ul className="mt-1 space-y-2">
                {state.result.needsInfo.map((n) => (
                  <li key={n.original} className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm">
                    <p className="break-words text-slate-600">「{n.original}」</p>
                    <p className="mt-1 text-slate-800">{n.question}</p>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {state.result.blocked.length > 0 && (
            <details className="mt-2 text-sm text-slate-600">
              <summary className="cursor-pointer">ルールで確かめて出さなかった案 {state.result.blocked.length}件</summary>
              <ul className="mt-1 list-disc space-y-1 pl-5">
                {state.result.blocked.map((b) => (
                  <li key={b.original}>
                    「{b.original}」: {b.reason}
                  </li>
                ))}
              </ul>
            </details>
          )}
          <p className="mt-2 text-xs text-slate-500">AIが作った案です。実行するたびに内容が変わることがあります。掲載する前に、事実と合っているか確かめてください。</p>
        </>
      )}
    </section>
  );
}
