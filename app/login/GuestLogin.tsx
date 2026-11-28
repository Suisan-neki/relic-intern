"use client";

import { useRouter } from "next/navigation";
import { SESSION_KEY, type Session, useStoredJSON } from "@/lib/storage";

const providerButton =
  "flex w-full items-center justify-center gap-2 rounded-md border border-slate-300 bg-white px-4 py-2 font-medium text-slate-400 disabled:cursor-not-allowed";

/**
 * ログイン画面。Google と GitHub のログインは準備中で、押せないようにしている。
 * いまはゲストとして使う。ゲストの情報（プロジェクトのルール、今月の点検枚数）はこのブラウザにだけ保存する。
 */
export function GuestLogin() {
  const router = useRouter();
  const [session, setSession] = useStoredJSON<Session>(SESSION_KEY, null);

  if (session) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <h1 className="text-xl font-bold text-slate-900">ゲストとして利用中です</h1>
        <p className="mt-2 text-slate-600">プロジェクトのルールと今月の点検枚数は、このブラウザにだけ保存しています。</p>
        <button type="button" className="mt-5 rounded-md border border-slate-300 px-4 py-2 text-sm hover:bg-slate-50" onClick={() => setSession(null)}>
          ゲストでの利用を終える
        </button>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-6">
      <h1 className="text-xl font-bold text-slate-900">ログイン</h1>
      <div className="mt-5 space-y-2">
        <button type="button" className={providerButton} disabled aria-describedby="provider-note">
          Googleでログイン<span className="text-xs">（準備中）</span>
        </button>
        <button type="button" className={providerButton} disabled aria-describedby="provider-note">
          GitHubでログイン<span className="text-xs">（準備中）</span>
        </button>
      </div>
      <p id="provider-note" className="mt-2 text-sm text-slate-600">
        GoogleとGitHubでのログインは準備中です。いまはゲストとしてお使いください。
      </p>
      <div className="my-5 h-px bg-slate-200" />
      <p className="mb-3 text-sm text-slate-600">登録は不要です。プロジェクトのルールと今月の点検枚数は、このブラウザにだけ保存します。</p>
      <button
        type="button"
        className="w-full rounded-md bg-blue-600 px-4 py-2 font-semibold text-white hover:bg-blue-700"
        onClick={() => {
          setSession({ mode: "guest" });
          router.push("/");
        }}
      >
        ゲストとして使う
      </button>
    </div>
  );
}
