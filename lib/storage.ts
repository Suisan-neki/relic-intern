"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";
import type { ProjectRules } from "./review/types";

// 画像と評価結果は保存しない。保存するのはプロジェクトのルールと利用枚数だけ（設計書 9章）
export const PROJECTS_KEY = "shotreview.projects.v1";
export const USAGE_KEY = "shotreview.usage.v1";
export const SESSION_KEY = "shotreview.session.v1";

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

function writeRaw(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // 保存できない環境（プライベートモードなど）では、このページを開いている間だけ有効
    memory.set(key, value);
  }
  listeners.forEach((l) => l());
}

const memory = new Map<string, string>();

/** localStorage の JSON を読み書きする。サーバー側の描画では fallback を返す */
export function useStoredJSON<T>(key: string, fallback: T): [T, (value: T) => void] {
  const raw = useSyncExternalStore(
    subscribe,
    () => readRaw(key) ?? memory.get(key) ?? null,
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
  const raw = readRaw(USAGE_KEY) ?? memory.get(USAGE_KEY) ?? null;
  let u = DEFAULT_USAGE;
  try {
    if (raw) u = JSON.parse(raw) as Usage;
  } catch {
    // 壊れた値は数え直す
  }
  writeRaw(USAGE_KEY, JSON.stringify({ month: thisMonth(), count: usedThisMonth(u) + n }));
}

export type Session = { phone: string } | null;
