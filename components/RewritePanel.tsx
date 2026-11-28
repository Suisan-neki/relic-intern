import { CATEGORY_TEXT } from "@/lib/rewrite/prompt";
import type { RewriteResponse } from "@/lib/rewrite/types";

export type RewriteState =
  | { status: "idle" }
  | { status: "running" }
  | { status: "done"; result: RewriteResponse }
  | { status: "error"; message: string };

/** 画面1枚分の、AIっぽい言い回しの書き直し案 */
export function RewritePanel({ state, onRun, disabled }: { state: RewriteState; onRun: () => void; disabled: boolean }) {
  return (
    <section className="mt-4 border-t border-slate-200 pt-3" aria-label="言い回しの書き直し案">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-sm font-semibold text-slate-800">AIっぽい言い回しの書き直し案</h4>
        {state.status !== "running" && (
          <button
            type="button"
            className="rounded-md border border-slate-300 px-2.5 py-1 text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-40"
            onClick={onRun}
            disabled={disabled}
          >
            {state.status === "idle" ? "書き直し案を出す" : "書き直し案を作り直す"}
          </button>
        )}
      </div>
      {state.status === "idle" && (
        <p className="mt-1 text-sm text-slate-600">「寄り添う」「シームレスな体験」のような言い回しを、意味を変えずにふだんの言葉にした案を出します。画像は送り直しません。</p>
      )}
      {state.status === "running" && (
        <p className="mt-1 text-sm text-slate-600" role="status">
          書き直し案を作っています…
        </p>
      )}
      {state.status === "error" && (
        <p className="mt-1 text-sm text-red-700" role="alert">
          {state.message}
        </p>
      )}
      {state.status === "done" && (
        <>
          {state.result.suggestions.length === 0 ? (
            <p className="mt-1 text-sm text-slate-700">書き直したほうがよい言い回しは見つかりませんでした。</p>
          ) : (
            <ul className="mt-2 space-y-2">
              {state.result.suggestions.map((s) => (
                <li key={s.original} className="rounded-lg border border-slate-200 p-3 text-sm">
                  <span className="text-xs text-slate-500">{CATEGORY_TEXT[s.category]}</span>
                  <p className="mt-1 break-words text-slate-500 line-through decoration-slate-400">「{s.original}」</p>
                  <p className="mt-1 break-words font-medium text-emerald-800">「{s.rewritten}」</p>
                  <p className="mt-1 text-slate-700">{s.reason}</p>
                </li>
              ))}
            </ul>
          )}
          {state.result.blocked.length > 0 && (
            <details className="mt-2 text-sm text-slate-600">
              <summary className="cursor-pointer">ルールに当たるため表示しなかった案 {state.result.blocked.length}件</summary>
              <ul className="mt-1 list-disc space-y-1 pl-5">
                {state.result.blocked.map((b) => (
                  <li key={b.original}>
                    「{b.original}」: {b.reason}
                  </li>
                ))}
              </ul>
            </details>
          )}
          <p className="mt-2 text-xs text-slate-500">AIが作った案です。実行するたびに内容が変わることがあります。採用する前に、意味が変わっていないか確かめてください。</p>
        </>
      )}
    </section>
  );
}
