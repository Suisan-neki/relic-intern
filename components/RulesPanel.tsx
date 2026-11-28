"use client";

import { useState } from "react";
import { DEFAULT_PROJECTS, PROJECTS_KEY, type Project, type ProjectsState, newProject, useStoredJSON } from "@/lib/storage";
import { RULE_LIMITS as L, RULE_LIMIT_MESSAGES as M, notesProblem } from "@/lib/review/limits";

const input = "w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm placeholder:text-slate-400";
const alertText = "mt-1 text-xs text-red-700";
const smallBtn = "rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-40";

/** 選択中のプロジェクトを返す。編集はその場で localStorage に保存する */
export function useActiveProject() {
  const [state, setState] = useStoredJSON<ProjectsState>(PROJECTS_KEY, DEFAULT_PROJECTS);
  const active = state.projects.find((p) => p.id === state.activeId) ?? state.projects[0] ?? DEFAULT_PROJECTS.projects[0];
  const update = (p: Project) => setState({ ...state, projects: state.projects.map((x) => (x.id === p.id ? p : x)) });
  return { state, setState, active, update };
}

export function RulesPanel() {
  const { state, setState, active, update } = useActiveProject();
  const [term, setTerm] = useState("");
  const [reason, setReason] = useState("");
  const [use, setUse] = useState("");
  const [avoid, setAvoid] = useState("");
  const avoidList = avoid.split(/[、,，\s]+/).map((s) => s.trim()).filter(Boolean);
  const avoidProblem =
    avoidList.length > L.avoidCount ? M.avoidCount : avoidList.some((a) => a.length > L.termLen) ? M.termLen : null;
  const bannedFull = active.banned_terms.length >= L.bannedCount;
  const preferredFull = active.preferred_terms.length >= L.preferredCount;
  const notesMsg = notesProblem(active.notes);
  const ruleCount = active.banned_terms.length + active.preferred_terms.length + active.notes.filter((n) => n.trim()).length;

  const addProject = () => {
    const name = window.prompt("プロジェクト名", `プロジェクト${state.projects.length + 1}`);
    if (!name?.trim()) return;
    if (name.trim().length > L.nameLen) {
      window.alert(M.nameLen);
      return;
    }
    const p = newProject(name.trim());
    setState({ activeId: p.id, projects: [...state.projects, p] });
  };
  const removeProject = () => {
    if (state.projects.length <= 1) return;
    if (!window.confirm(`「${active.name}」とそのルールを削除します。よろしいですか？`)) return;
    const rest = state.projects.filter((p) => p.id !== active.id);
    setState({ activeId: rest[0].id, projects: rest });
  };
  const addBanned = () => {
    if (!term.trim() || bannedFull) return;
    update({ ...active, banned_terms: [...active.banned_terms, { term: term.trim(), ...(reason.trim() ? { reason: reason.trim() } : {}) }] });
    setTerm("");
    setReason("");
  };
  const addPreferred = () => {
    if (!use.trim() || !avoidList.length || avoidProblem || preferredFull) return;
    update({ ...active, preferred_terms: [...active.preferred_terms, { use: use.trim(), avoid: avoidList }] });
    setUse("");
    setAvoid("");
  };

  return (
    <details className="group rounded-xl border border-slate-200 bg-white">
      <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-2 px-4 py-3">
        <span className="font-semibold text-slate-900">
          プロジェクトのルール
          <span className="ml-2 text-sm font-normal text-slate-500">
            {active.name}・{ruleCount}件
          </span>
        </span>
        <span className="text-sm text-blue-700 group-open:hidden">開いて編集</span>
        <span className="hidden text-sm text-blue-700 group-open:inline">閉じる</span>
      </summary>

      <div className="space-y-6 border-t border-slate-200 px-4 py-4">
        <div className="flex flex-wrap items-end gap-2">
          <label className="text-sm">
            <span className="mb-1 block text-slate-600">プロジェクト</span>
            <select
              className={input + " min-w-48"}
              value={active.id}
              onChange={(e) => setState({ ...state, activeId: e.target.value })}
            >
              {state.projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          <button type="button" className={smallBtn} onClick={addProject}>
            プロジェクトを追加
          </button>
          <button type="button" className={smallBtn} onClick={removeProject} disabled={state.projects.length <= 1}>
            このプロジェクトを削除
          </button>
        </div>

        <section>
          <h3 className="text-sm font-semibold text-slate-900">使わない言葉</h3>
          <p className="mt-1 text-xs text-slate-500">画面にこの言葉があれば、毎回同じように指摘します。</p>
          <ul className="mt-2 space-y-1">
            {active.banned_terms.map((t, i) => (
              <li key={`${t.term}-${i}`} className="flex items-center justify-between gap-2 rounded-md bg-slate-50 px-2.5 py-1.5 text-sm">
                <span>
                  「{t.term}」{t.reason && <span className="text-slate-500">（{t.reason}）</span>}
                </span>
                <button
                  type="button"
                  className="text-xs text-slate-500 hover:text-red-700"
                  onClick={() => update({ ...active, banned_terms: active.banned_terms.filter((_, j) => j !== i) })}
                  aria-label={`「${t.term}」を削除`}
                >
                  削除
                </button>
              </li>
            ))}
          </ul>
          <form
            className="mt-2 grid gap-2 sm:grid-cols-[1fr_2fr_auto]"
            onSubmit={(e) => {
              e.preventDefault();
              addBanned();
            }}
          >
            <input className={input} value={term} onChange={(e) => setTerm(e.target.value)} placeholder="言葉（例: ユーザー）" aria-label="使わない言葉" maxLength={L.termLen} />
            <input className={input} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="理由（省略できます）" aria-label="理由" maxLength={L.reasonLen} />
            <button type="submit" className={smallBtn} disabled={!term.trim() || bannedFull}>
              追加
            </button>
          </form>
          {bannedFull && <p className={alertText}>{M.bannedCount}</p>}
        </section>

        <section>
          <h3 className="text-sm font-semibold text-slate-900">統一する表記</h3>
          <p className="mt-1 text-xs text-slate-500">避けたい言葉が使われていたら、統一先の言葉に直すよう指摘します。避けたい言葉が複数あるときは読点（、）で区切ります。</p>
          <ul className="mt-2 space-y-1">
            {active.preferred_terms.map((t, i) => (
              <li key={`${t.use}-${i}`} className="flex items-center justify-between gap-2 rounded-md bg-slate-50 px-2.5 py-1.5 text-sm">
                <span>
                  「{t.use}」に統一<span className="text-slate-500">（避ける: {t.avoid.join("、")}）</span>
                </span>
                <button
                  type="button"
                  className="text-xs text-slate-500 hover:text-red-700"
                  onClick={() => update({ ...active, preferred_terms: active.preferred_terms.filter((_, j) => j !== i) })}
                  aria-label={`「${t.use}」への統一を削除`}
                >
                  削除
                </button>
              </li>
            ))}
          </ul>
          <form
            className="mt-2 grid gap-2 sm:grid-cols-[1fr_2fr_auto]"
            onSubmit={(e) => {
              e.preventDefault();
              addPreferred();
            }}
          >
            <input className={input} value={use} onChange={(e) => setUse(e.target.value)} placeholder="統一先（例: ログアウト）" aria-label="統一先の言葉" maxLength={L.termLen} />
            <input className={input} value={avoid} onChange={(e) => setAvoid(e.target.value)} placeholder="避ける言葉（例: サインアウト、ログオフ）" aria-label="避ける言葉" />
            <button type="submit" className={smallBtn} disabled={!use.trim() || !avoidList.length || !!avoidProblem || preferredFull}>
              追加
            </button>
          </form>
          {(avoidProblem || preferredFull) && (
            <p className={alertText} role="alert">
              {avoidProblem ?? M.preferredCount}
            </p>
          )}
        </section>

        <section>
          <h3 className="text-sm font-semibold text-slate-900">そのほかのルール</h3>
          <p className="mt-1 text-xs text-slate-500">1行に1つ書きます。AIが画面と照らし合わせて判断します。</p>
          <textarea
            className={input + " mt-2 min-h-24"}
            value={active.notes.join("\n")}
            onChange={(e) => update({ ...active, notes: e.target.value.split("\n") })}
            placeholder="例: ボタンは「〜する」の形で書く"
            aria-label="そのほかのルール"
            aria-invalid={!!notesMsg}
          />
          {notesMsg && (
            <p className={alertText} role="alert">
              {notesMsg}直すまで点検を始められません。
            </p>
          )}
        </section>
      </div>
    </details>
  );
}
