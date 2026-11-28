import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/SiteHeader";
import { PLANS, SITE_NAME } from "@/lib/site";

export const metadata: Metadata = { title: `料金プラン | ${SITE_NAME}` };

export default function PricingPage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">
        <h1 className="text-2xl font-bold text-slate-900">料金プラン</h1>
        <p className="mt-2 text-slate-600">点検した画面の枚数で選べます。医療機関の担当者や、医療機関のサイトを作る制作会社に向けたプランです。どのプランも、画像と点検結果はサーバーに保存しません。</p>
        <div className="mt-6 grid gap-4 md:grid-cols-3">
          {PLANS.map((p) => (
            <section key={p.id} className="flex flex-col rounded-xl border border-slate-200 bg-white p-5">
              <h2 className="text-lg font-semibold text-slate-900">{p.name}</h2>
              <p className="mt-3">
                <span className="text-3xl font-bold text-slate-900">{p.price}</span>
                <span className="text-slate-500">{p.unit}</span>
              </p>
              <p className="mt-1 font-medium text-slate-700">{p.screens}</p>
              <ul className="mt-4 flex-1 space-y-1.5 text-sm text-slate-700">
                {p.features.map((f) => (
                  <li key={f}>・{f}</li>
                ))}
              </ul>
              <Link
                href={p.id === "free" ? "/" : "/login"}
                className={`mt-5 rounded-md px-4 py-2 text-center text-sm font-semibold ${
                  p.id === "personal" ? "bg-blue-600 text-white hover:bg-blue-700" : "border border-slate-300 text-slate-800 hover:bg-slate-50"
                }`}
              >
                {p.id === "free" ? "無料で点検する" : `${p.name}プランを申し込む`}
              </Link>
            </section>
          ))}
        </div>
      </main>
    </>
  );
}
