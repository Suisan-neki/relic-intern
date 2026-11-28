"use client";

/* eslint-disable @next/next/no-img-element -- ブラウザ内の object URL を表示するため next/image は使わない */
import { RULE_BY_ID } from "@/lib/review/rules";
import type { Finding, ScreenReviewResponse } from "@/lib/review/types";
import type { MedicalFinding } from "@/lib/medicalAd/types";
import { SeverityBadge, Tag } from "./Badges";
import { MedicalAdFindings } from "./MedicalAdFindings";
import { MedicalFixPanel, type FixState } from "./MedicalFixPanel";

export type ItemStatus = "queued" | "running" | "done" | "error";

export type ScreenItem = {
  id: string;
  name: string;
  previewUrl: string;
  status: ItemStatus;
  tall?: boolean;
  result?: ScreenReviewResponse;
  error?: string;
  /** 医療広告ガイドラインに沿った修正案。点検し直したら消す */
  fix?: FixState;
};

const STATUS_TEXT: Record<ItemStatus, string> = { queued: "点検待ち", running: "点検中…", done: "点検済み", error: "点検できませんでした" };

function FindingItem({ f }: { f: Finding }) {
  const rule = RULE_BY_ID[f.rule_id];
  return (
    <li className="rounded-lg border border-slate-200 p-3">
      <div className="flex flex-wrap items-center gap-1.5">
        <SeverityBadge severity={f.severity} />
        {f.needs_confirmation && <Tag tone="violet">要確認</Tag>}
        {f.source === "term_check" && <Tag tone="blue">ルール照合</Tag>}
        <span className="text-xs text-slate-500">
          {f.rule_id} {rule?.title}
        </span>
      </div>
      {f.quote && <p className="mt-2 break-words font-medium text-slate-900">「{f.quote}」</p>}
      <dl className="mt-2 grid grid-cols-[4.5em_1fr] gap-x-2 gap-y-1 text-sm">
        <dt className="text-slate-500">場所</dt>
        <dd className="text-slate-700">{f.location}</dd>
        <dt className="text-slate-500">問題</dt>
        <dd className="text-slate-800">{f.problem}</dd>
        <dt className="text-slate-500">直し方</dt>
        <dd className="text-slate-800">{f.suggestion}</dd>
        {f.suggested_text && (
          <>
            <dt className="text-slate-500">修正案</dt>
            <dd className="font-medium text-emerald-800">「{f.suggested_text}」</dd>
          </>
        )}
      </dl>
    </li>
  );
}

export function ScreenCard({
  item,
  visible,
  medical,
  fixable,
  onRetry,
  onFix,
  onRemove,
  onCopy,
  disabled,
}: {
  item: ScreenItem;
  visible: Finding[];
  /** 医療広告ガイドラインの指摘（点検が終わった画面だけ） */
  medical: MedicalFinding[];
  /** 言い換えで直せる表現の指摘があるか */
  fixable: boolean;
  onRetry: () => void;
  onFix: () => void;
  onRemove: () => void;
  onCopy: () => void;
  disabled: boolean;
}) {
  const total = item.result?.findings.length ?? 0;
  const hidden = total - visible.length;
  const medicalCount = medical.length;
  const fixCount = item.fix?.status === "done" ? item.fix.result.suggestions.length + item.fix.result.needsInfo.length : 0;
  return (
    <article className="rounded-xl border border-slate-200 bg-white" aria-busy={item.status === "running"}>
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-2.5">
        <h3 className="min-w-0 truncate font-semibold text-slate-900" title={item.name}>
          {item.name}
        </h3>
        <div className="flex items-center gap-2 text-sm">
          <span className={item.status === "error" ? "text-red-700" : "text-slate-500"}>{STATUS_TEXT[item.status]}</span>
          {item.status === "done" && total + medicalCount + fixCount > 0 && (
            <button type="button" className="rounded-md border border-slate-300 px-2 py-1 text-slate-700 hover:bg-slate-50" onClick={onCopy}>
              この画面の指摘をコピー
            </button>
          )}
          <button
            type="button"
            className="rounded-md px-2 py-1 text-slate-500 hover:text-red-700 disabled:opacity-40"
            onClick={onRemove}
            disabled={disabled}
            aria-label={`${item.name}を一覧から外す`}
          >
            一覧から外す
          </button>
        </div>
      </header>
      <div className="grid gap-4 p-4 md:grid-cols-[220px_1fr]">
        <div className="max-h-96 overflow-auto rounded-md border border-slate-200 bg-slate-50">
          <img src={item.previewUrl} alt={`${item.name}のプレビュー`} className="w-full" />
        </div>
        <div className="min-w-0">
          {item.tall && (
            <p className="mb-3 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">
              縦に長い画像は文字が読み取りにくくなる場合があります。画面ごとに分けて撮ると精度が上がります。
            </p>
          )}
          {item.status === "queued" && <p className="text-sm text-slate-500">「点検する」を押すと点検を始めます。</p>}
          {item.status === "running" && (
            <div className="space-y-2" role="status">
              <p className="text-sm text-slate-600">点検中…</p>
              <div className="h-2 w-2/3 animate-pulse rounded bg-slate-200" />
              <div className="h-2 w-1/2 animate-pulse rounded bg-slate-200" />
            </div>
          )}
          {item.status === "error" && (
            <div className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">
              <p>{item.error}</p>
              <button type="button" className="mt-2 rounded-md bg-white px-2.5 py-1 font-medium text-red-800 ring-1 ring-red-200 hover:bg-red-100 disabled:opacity-40" onClick={onRetry} disabled={disabled}>
                再試行
              </button>
            </div>
          )}
          {item.status === "done" && item.result && (
            <>
              {item.result.screen_purpose && <p className="mb-3 text-sm text-slate-600">画面の目的: {item.result.screen_purpose}</p>}
              <MedicalAdFindings findings={medical} />
              {fixable && <MedicalFixPanel state={item.fix ?? { status: "idle" }} onRun={onFix} disabled={disabled} />}
              <details className="mt-4 border-t border-slate-200 pt-3" data-testid="other-findings">
                <summary className="cursor-pointer text-sm font-semibold text-slate-700">
                  そのほかの文言の指摘（{visible.length}件{hidden > 0 ? `、絞り込みで${hidden}件を非表示` : ""}）
                </summary>
                <p className="mt-1 text-xs text-slate-500">医療広告とは別に、AIとの開発で残りやすい言葉、分かりにくい文言、情報の配置を点検した結果です。</p>
                {total === 0 ? (
                  <p className="mt-2 text-sm text-slate-700">点検ルールに当てはまる問題は見つかりませんでした。</p>
                ) : (
                  <>
                    <ul className="mt-2 space-y-2">
                      {visible.map((f, i) => (
                        <FindingItem key={`${f.rule_id}-${i}`} f={f} />
                      ))}
                    </ul>
                    {hidden > 0 && <p className="mt-2 text-xs text-slate-500">絞り込みで{hidden}件を非表示にしています。</p>}
                  </>
                )}
              </details>
            </>
          )}
        </div>
      </div>
    </article>
  );
}
