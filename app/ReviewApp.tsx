"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CrossPanel, type CrossState } from "@/components/CrossPanel";
import { RulesPanel, useActiveProject } from "@/components/RulesPanel";
import { ScreenCard, type ScreenItem } from "@/components/ScreenCard";
import { SEVERITY_TEXT } from "@/components/Badges";
import { MEDICAL_SEVERITY_TEXT } from "@/components/MedicalAdFindings";
import { ClientError, postCross, postReview, postRewrite } from "@/lib/api";
import { copyText, toMarkdown } from "@/lib/copy";
import { ACCEPT_TYPES, ImageError, type PreparedImage, prepareImage } from "@/lib/image";
import { checkTexts } from "@/lib/medicalAd/check";
import { medicalAdRulePack } from "@/lib/medicalAd/rules";
import type { MedicalFinding } from "@/lib/medicalAd/types";
import { rulesProblem } from "@/lib/review/limits";
import { CATEGORIES, type CategoryId, categoryOf } from "@/lib/review/rules";
import type { Finding, ProjectRules, Severity } from "@/lib/review/types";
import { FREE_LIMIT } from "@/lib/site";
import { DEFAULT_USAGE, MEDICAL_AD_KEY, USAGE_KEY, type Usage, addUsage, useStoredJSON, usedThisMonth } from "@/lib/storage";

const MAX_FILES = 10;
const CONCURRENCY = 3;
const SEVERITIES: Severity[] = ["high", "medium", "low"];

type Notice = { kind: "info" | "warn"; text: string; link?: { href: string; label: string } } | null;

/** 指定した数まで同時に処理する */
async function pool<T>(list: T[], size: number, fn: (x: T) => Promise<void>) {
  const queue = [...list];
  await Promise.all(
    Array.from({ length: Math.min(size, queue.length) }, async () => {
      while (queue.length) await fn(queue.shift()!);
    }),
  );
}

/** 同じファイル名が並んだときに、画面を区別できる名前にする */
function uniqueName(name: string, taken: Set<string>) {
  if (!taken.has(name)) return name;
  const dot = name.lastIndexOf(".");
  const [base, ext] = dot > 0 ? [name.slice(0, dot), name.slice(dot)] : [name, ""];
  for (let i = 2; ; i++) if (!taken.has(`${base} (${i})${ext}`)) return `${base} (${i})${ext}`;
}

export function ReviewApp() {
  const { active } = useActiveProject();
  const [usage] = useStoredJSON<Usage>(USAGE_KEY, DEFAULT_USAGE);
  const [medicalOn, setMedicalOn] = useStoredJSON<boolean>(MEDICAL_AD_KEY, false);
  const [items, setItems] = useState<ScreenItem[]>([]);
  const [cross, setCross] = useState<CrossState>({ status: "idle" });
  const [running, setRunning] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  const [toast, setToast] = useState("");
  const [sevFilter, setSevFilter] = useState<Record<Severity, boolean>>({ high: true, medium: true, low: true });
  const [catFilter, setCatFilter] = useState<Record<CategoryId, boolean>>({ AI: true, TX: true, LY: true, PJ: true });

  // 並列処理の途中でも最新の一覧を読めるよう、state と同じ内容を ref にも持つ
  const itemsRef = useRef<ScreenItem[]>([]);
  const files = useRef(new Map<string, File>());
  const prepared = useRef(new Map<string, PreparedImage>());
  const inputRef = useRef<HTMLInputElement>(null);
  const crossGen = useRef(0);

  const updateItems = useCallback((fn: (prev: ScreenItem[]) => ScreenItem[]) => {
    itemsRef.current = fn(itemsRef.current);
    setItems(itemsRef.current);
  }, []);
  const patch = useCallback(
    (id: string, p: Partial<ScreenItem>) => updateItems((prev) => prev.map((x) => (x.id === id ? { ...x, ...p } : x))),
    [updateItems],
  );

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 2500);
    return () => clearTimeout(t);
  }, [toast]);

  // ページを離れるときにプレビュー用の object URL を解放する
  useEffect(() => () => itemsRef.current.forEach((x) => URL.revokeObjectURL(x.previewUrl)), []);

  const rulesForRequest = (): ProjectRules | null => {
    const r: ProjectRules = { name: active.name, banned_terms: active.banned_terms, preferred_terms: active.preferred_terms, notes: active.notes };
    return r.banned_terms.length || r.preferred_terms.length || r.notes.some((n) => n.trim()) ? r : null;
  };

  const addFiles = (list: FileList | File[]) => {
    const incoming = Array.from(list);
    const ok = incoming.filter((f) => ACCEPT_TYPES.includes(f.type));
    const room = MAX_FILES - itemsRef.current.length;
    const accepted = ok.slice(0, Math.max(0, room));
    const messages: string[] = [];
    if (ok.length < incoming.length) messages.push("PNG、JPEG、WebP以外のファイルは追加していません。");
    if (accepted.length < ok.length) messages.push(`一度に点検できるのは${MAX_FILES}枚までです。`);
    setNotice(messages.length ? { kind: "warn", text: messages.join("") } : null);
    if (!accepted.length) return;
    const taken = new Set(itemsRef.current.map((x) => x.name));
    const added = accepted.map((file) => {
      const id = crypto.randomUUID();
      const name = uniqueName(file.name, taken);
      taken.add(name);
      files.current.set(id, file);
      return { id, name, previewUrl: URL.createObjectURL(file), status: "queued" as const };
    });
    updateItems((prev) => [...prev, ...added]);
    crossGen.current++;
    setCross({ status: "idle" });
  };

  const removeItem = (id: string) => {
    const it = itemsRef.current.find((x) => x.id === id);
    if (it) URL.revokeObjectURL(it.previewUrl);
    files.current.delete(id);
    prepared.current.delete(id);
    updateItems((prev) => prev.filter((x) => x.id !== id));
    crossGen.current++;
    setCross({ status: "idle" });
  };

  const reviewOne = async (id: string, rules: ProjectRules | null) => {
    const file = files.current.get(id);
    const item = itemsRef.current.find((x) => x.id === id);
    if (!file || !item) return;
    patch(id, { status: "running", error: undefined });
    try {
      let img = prepared.current.get(id);
      if (!img) {
        img = await prepareImage(file);
        prepared.current.set(id, img);
      }
      const result = await postReview(img.blob, item.name, rules);
      addUsage(1);
      patch(id, { status: "done", result, tall: img.tall });
    } catch (e) {
      const message = e instanceof ImageError || e instanceof ClientError ? e.message : "点検に失敗しました。もう一度お試しください。";
      patch(id, { status: "error", error: message });
    }
  };

  const runCross = async () => {
    // 画面の組が変わったら番号が進む。照合中に変わった場合、届いた結果は古い組のものなので捨てる
    const gen = ++crossGen.current;
    const done = itemsRef.current.filter((x) => x.status === "done" && x.result && x.result.texts.length);
    if (done.length < 2) {
      setCross({ status: "idle" });
      return;
    }
    setCross({ status: "running" });
    try {
      const res = await postCross(done.map((x) => ({ name: x.name, texts: x.result!.texts })));
      if (gen !== crossGen.current) return;
      setCross({ status: "done", findings: res.cross_findings });
    } catch (e) {
      if (gen !== crossGen.current) return;
      setCross({ status: "error", message: e instanceof ClientError ? e.message : "表記ゆれの点検に失敗しました。" });
    }
  };

  const run = async (ids: string[]) => {
    if (!ids.length || running) return;
    const problem = rulesProblem(active);
    if (problem) {
      setNotice({ kind: "warn", text: `${problem}プロジェクトのルールを直してから点検してください。` });
      return;
    }
    const remaining = FREE_LIMIT - usedThisMonth(usage);
    if (ids.length > remaining) {
      setNotice({
        kind: "warn",
        text: `無料プランで点検できるのは月${FREE_LIMIT}枚までです。今月の残りは${Math.max(0, remaining)}枚です。`,
        link: { href: "/pricing", label: "料金プランを見る" },
      });
      return;
    }
    setNotice(null);
    setRunning(true);
    setCross({ status: "idle" });
    const rules = rulesForRequest();
    updateItems((prev) =>
      prev.map((x) => (ids.includes(x.id) ? { ...x, status: "queued", result: undefined, error: undefined, rewrite: undefined } : x)),
    );
    await pool(ids, CONCURRENCY, (id) => reviewOne(id, rules));
    // 画面横断の照合が終わるまで、画面の追加・削除と再点検を止めておく
    await runCross();
    setRunning(false);
  };

  const rewriteOne = async (id: string) => {
    const item = itemsRef.current.find((x) => x.id === id);
    if (!item?.result) return;
    patch(id, { rewrite: { status: "running" } });
    try {
      const result = await postRewrite(item.result.texts, rulesForRequest(), medicalOn);
      // 待っている間に点検し直された画面には、古い書き起こしの案を付けない
      if (itemsRef.current.find((x) => x.id === id)?.result !== item.result) return;
      patch(id, { rewrite: { status: "done", result } });
    } catch (e) {
      patch(id, { rewrite: { status: "error", message: e instanceof ClientError ? e.message : "書き直し案を作れませんでした。もう一度お試しください。" } });
    }
  };

  const toggleMedical = (on: boolean) => {
    setMedicalOn(on);
    // 書き直し案は医療広告のルールでも再検査しているので、切り替えたら作り直してもらう
    updateItems((prev) => prev.map((x) => (x.rewrite?.status === "done" ? { ...x, rewrite: undefined } : x)));
  };

  const pending = items.filter((x) => x.status === "queued" || x.status === "error");
  const doneItems = items.filter((x) => x.status === "done" && x.result);
  const failedCount = items.filter((x) => x.status === "error").length;
  const filtered = SEVERITIES.some((s) => !sevFilter[s]) || CATEGORIES.some((c) => !catFilter[c.id]);
  const runTargets = pending.length ? pending.map((x) => x.id) : items.map((x) => x.id);

  const visibleOf = useCallback(
    (fs: Finding[]) => fs.filter((f) => sevFilter[f.severity] && catFilter[categoryOf(f.rule_id)]),
    [sevFilter, catFilter],
  );
  // 医療広告の判定はAIを使わないルール照合なので、書き起こしがあればブラウザでその場で判定する。
  // 点検後に切り替えても、画像を送り直さずに結果が出る
  const medicalById = useMemo(() => {
    const m = new Map<string, MedicalFinding[]>();
    if (!medicalOn) return m;
    doneItems.forEach((x) => m.set(x.id, checkTexts(x.result!.texts, medicalAdRulePack)));
    return m;
  }, [doneItems, medicalOn]);
  const medicalCounts = useMemo(() => {
    const c = { high: 0, review: 0 };
    medicalById.forEach((fs) => fs.forEach((f) => c[f.severity]++));
    return c;
  }, [medicalById]);

  const counts = useMemo(() => {
    const c = { high: 0, medium: 0, low: 0 };
    doneItems.forEach((x) => x.result!.findings.forEach((f) => c[f.severity]++));
    return c;
  }, [doneItems]);

  const rewritesOf = (x: ScreenItem) => (x.rewrite?.status === "done" ? x.rewrite.result.suggestions : []);

  const copyAll = async () => {
    const md = toMarkdown(
      doneItems.map((x) => ({ name: x.name, findings: visibleOf(x.result!.findings), medical: medicalById.get(x.id), rewrites: rewritesOf(x) })),
      cross.status === "done" ? cross.findings : [],
    );
    setToast((await copyText(md)) ? "指摘をコピーしました" : "コピーできませんでした");
  };

  const downloadJson = () => {
    const data = {
      project: active.name,
      screens: doneItems.map((x) => ({
        name: x.name,
        screen_purpose: x.result!.screen_purpose,
        findings: x.result!.findings,
        ...(medicalOn && { medical_ad_findings: medicalById.get(x.id) ?? [] }),
        ...(x.rewrite?.status === "done" && { rewrite_suggestions: x.rewrite.result.suggestions }),
      })),
      ...(medicalOn && { medical_ad_rule_pack: { name: medicalAdRulePack.name, version: medicalAdRulePack.version, based_on: medicalAdRulePack.basedOn } }),
      cross_findings: cross.status === "done" ? cross.findings : [],
    };
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: "shotreview-result.json" });
    a.click();
    URL.revokeObjectURL(url);
  };

  const chip = (on: boolean) =>
    `rounded-full px-3 py-1 text-sm ring-1 ring-inset ${on ? "bg-slate-900 text-white ring-slate-900" : "bg-white text-slate-600 ring-slate-300 hover:bg-slate-50"}`;

  return (
    <div className="space-y-5">
      <RulesPanel />

      <section
        className={`rounded-xl border-2 border-dashed bg-white p-6 text-center transition ${dragging ? "border-blue-500 bg-blue-50" : "border-slate-300"}`}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (!running) addFiles(e.dataTransfer.files);
        }}
        aria-label="スクリーンショットのアップロード"
      >
        <p className="text-slate-700">点検したい画面のスクリーンショットをここにドラッグ&ドロップ</p>
        <p className="mt-1 text-sm text-slate-500">PNG、JPEG、WebP・最大{MAX_FILES}枚・1枚10MBまで</p>
        <label className="mt-4 inline-flex items-center gap-2 text-sm text-slate-700">
          <input type="checkbox" className="h-4 w-4" checked={medicalOn} onChange={(e) => toggleMedical(e.target.checked)} />
          医療広告ガイドラインでも点検する
        </label>
        <div className="mt-3 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-40"
            onClick={() => inputRef.current?.click()}
            disabled={running || items.length >= MAX_FILES}
          >
            ファイルを選ぶ
          </button>
          <button
            type="button"
            className="rounded-md bg-blue-600 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:bg-slate-300"
            onClick={() => run(runTargets)}
            disabled={running || items.length === 0}
          >
            {running ? "点検中…" : items.length === 0 ? "点検する" : pending.length ? `点検する（${pending.length}枚）` : `もう一度点検する（${items.length}枚）`}
          </button>
        </div>
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPT_TYPES.join(",")}
          multiple
          hidden
          onChange={(e) => {
            if (e.target.files) addFiles(e.target.files);
            e.target.value = "";
          }}
        />
        {running && cross.status !== "running" && <p className="mt-3 text-sm text-slate-600" role="status">1枚あたり10〜25秒かかります。3枚ずつ同時に点検しています。</p>}
        {notice && (
          <p className={`mt-3 text-sm ${notice.kind === "warn" ? "text-amber-800" : "text-slate-600"}`} role="alert">
            {notice.text}
            {notice.link && (
              <Link href={notice.link.href} className="ml-2 font-medium text-blue-700 underline">
                {notice.link.label}
              </Link>
            )}
          </p>
        )}
      </section>

      {doneItems.length > 0 && (
        <section className="rounded-xl border border-slate-200 bg-white p-4" aria-label="結果の概要">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-slate-800">
              <strong>{doneItems.length}</strong>画面で
              {SEVERITIES.map((s) => (
                <span key={s} className="ml-3 text-sm">
                  {SEVERITY_TEXT[s]} <strong className="text-base">{counts[s]}</strong>件
                </span>
              ))}
              {medicalOn && (
                <span className="ml-3 text-sm">
                  医療広告 {MEDICAL_SEVERITY_TEXT.high} <strong className="text-base">{medicalCounts.high}</strong>件・{MEDICAL_SEVERITY_TEXT.review}{" "}
                  <strong className="text-base">{medicalCounts.review}</strong>件
                </span>
              )}
              {failedCount > 0 && <span className="ml-3 text-sm font-medium text-red-700">点検できなかった画面 {failedCount}枚</span>}
            </p>
            <div className="flex gap-2">
              <button type="button" className="rounded-md bg-slate-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-slate-700" onClick={copyAll}>
                {filtered ? "絞り込んだ指摘をコピー" : "指摘をすべてコピー"}
              </button>
              <button type="button" className="rounded-md border border-slate-300 px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50" onClick={downloadJson}>
                JSONで保存
              </button>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2" role="group" aria-label="絞り込み">
            {SEVERITIES.map((s) => (
              <button key={s} type="button" aria-pressed={sevFilter[s]} className={chip(sevFilter[s])} onClick={() => setSevFilter({ ...sevFilter, [s]: !sevFilter[s] })}>
                {SEVERITY_TEXT[s]}
              </button>
            ))}
            <span className="mx-1 h-5 w-px bg-slate-200" />
            {CATEGORIES.map((c) => (
              <button key={c.id} type="button" aria-pressed={catFilter[c.id]} className={chip(catFilter[c.id])} onClick={() => setCatFilter({ ...catFilter, [c.id]: !catFilter[c.id] })}>
                {c.label}
              </button>
            ))}
          </div>
        </section>
      )}

      <CrossPanel state={cross} onRetry={runCross} />

      <div className="space-y-4">
        {items.map((item) => (
          <ScreenCard
            key={item.id}
            item={item}
            visible={item.result ? visibleOf(item.result.findings) : []}
            medical={medicalOn ? (medicalById.get(item.id) ?? null) : null}
            disabled={running}
            onRetry={() => run([item.id])}
            onRewrite={() => rewriteOne(item.id)}
            onRemove={() => removeItem(item.id)}
            onCopy={async () => {
              const md = toMarkdown([
                { name: item.name, findings: visibleOf(item.result!.findings), medical: medicalById.get(item.id), rewrites: rewritesOf(item) },
              ]);
              setToast((await copyText(md)) ? `${item.name}の指摘をコピーしました` : "コピーできませんでした");
            }}
          />
        ))}
      </div>

      {toast && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 rounded-md bg-slate-900 px-4 py-2 text-sm text-white shadow-lg" role="status">
          {toast}
        </div>
      )}
    </div>
  );
}
