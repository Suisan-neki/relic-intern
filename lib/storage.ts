"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";
import type { ProjectRules } from "./review/types";

// 画像と評価結果は保存しない。保存するのはプロジェクトのルールと利用枚数だけ（設計書 9章）
export const PROJECTS_KEY = "shotreview.projects.v1";
export const USAGE_KEY = "shotreview.usage.v1";
export const SESSION_KEY = "shotreview.session.v1";
/** 医療広告ガイドラインでも点検するか（true / false） */
export const MEDICAL_AD_KEY = "shotreview.medicalAd.v1";

const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

function readRaw(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

// 保存できない環境（プライベートモード、容量不足など）では、このページを開いている間だけ有効な値をここに置く
const memory = new Map<string, string>();

/**
 * いま有効な値を読む。書き込みに失敗した後は localStorage に古い値が残っているので、メモリの値を優先する。
 * 書き込みが成功したらメモリの値は消すので、通常は localStorage の値を読む。
 */
function readCurrent(key: string): string | null {
  return memory.has(key) ? memory.get(key)! : readRaw(key);
}

function writeRaw(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
    memory.delete(key);
  } catch {
    memory.set(key, value);
  }
  listeners.forEach((l) => l());
}

/** localStorage の JSON を読み書きする。サーバー側の描画では fallback を返す */
export function useStoredJSON<T>(key: string, fallback: T): [T, (value: T) => void] {
  const raw = useSyncExternalStore(
    subscribe,
    () => readCurrent(key),
    () => null,
  );
  const value = useMemo(() => {
    if (raw === null) return fallback;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return fallback;
    }
    // fallback は呼び出し側で固定値を渡す前提
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [raw]);
  const set = useCallback((v: T) => writeRaw(key, JSON.stringify(v)), [key]);
  return [value, set];
}

export type Project = ProjectRules & { id: string };
export type ProjectsState = { activeId: string; projects: Project[] };

export function newProject(name: string): Project {
  return { id: crypto.randomUUID(), name, banned_terms: [], preferred_terms: [], notes: [] };
}

export const DEFAULT_PROJECTS: ProjectsState = {
  activeId: "default",
  projects: [{ id: "default", name: "マイプロジェクト", banned_terms: [], preferred_terms: [], notes: [] }],
};

export type Usage = { month: string; count: number };
export const thisMonth = () => new Date().toISOString().slice(0, 7);
export const DEFAULT_USAGE: Usage = { month: "", count: 0 };

export function usedThisMonth(u: Usage) {
  // 事前描画（サーバー側）では保存値がなく count は0になる。そのとき現在時刻を読まない（cacheComponents の制約）
  if (!u.count) return 0;
  return u.month === thisMonth() ? u.count : 0;
}

/** 並列の点検が同時に終わっても数え漏れないよう、毎回 localStorage の最新値に足す */
export function addUsage(n: number) {
  const raw = readCurrent(USAGE_KEY);
  let u = DEFAULT_USAGE;
  try {
    if (raw) u = JSON.parse(raw) as Usage;
  } catch {
    // 壊れた値は数え直す
  }
  writeRaw(USAGE_KEY, JSON.stringify({ month: thisMonth(), count: usedThisMonth(u) + n }));
}

/**
 * ゲストとして使っているか。Google と GitHub のログインは準備中。
 * 以前の電話番号認証の画面で保存した値（{ phone }）も、ゲストとして扱う。
 */
export type Session = { mode: "guest" } | { phone: string } | null;
