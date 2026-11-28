"use client";

import Link from "next/link";
import { FREE_LIMIT, SITE_NAME } from "@/lib/site";
import { DEFAULT_USAGE, SESSION_KEY, USAGE_KEY, type Session, type Usage, useStoredJSON, usedThisMonth } from "@/lib/storage";

export function SiteHeader() {
  const [usage] = useStoredJSON<Usage>(USAGE_KEY, DEFAULT_USAGE);
  const [session] = useStoredJSON<Session>(SESSION_KEY, null);
  const remaining = Math.max(0, FREE_LIMIT - usedThisMonth(usage));

  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        <Link href="/" className="text-lg font-bold tracking-tight text-slate-900">
          {SITE_NAME}
        </Link>
        <nav className="flex items-center gap-4 text-sm">
          <span className="text-slate-600" aria-live="polite">
            今月の残り <strong className="text-slate-900">{remaining}</strong> 枚
          </span>
          <Link href="/pricing" className="text-slate-700 hover:text-blue-700">
            料金プラン
          </Link>
          {session ? (
            <Link href="/login" className="text-slate-700 hover:text-blue-700">
              {session.phone.replace(/\d(?=\d{4})/g, "•")}
            </Link>
          ) : (
            <Link href="/login" className="rounded-md bg-slate-900 px-3 py-1.5 font-medium text-white hover:bg-slate-700">
              ログイン
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
