import { SiteHeader } from "@/components/SiteHeader";
import { SITE_TAGLINE } from "@/lib/site";
import { ReviewApp } from "./ReviewApp";

export default function Home() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">{SITE_TAGLINE}</h1>
        <p className="mt-2 max-w-3xl text-slate-600">
          AIとの開発で残りやすい言葉や注記、分かりにくい文言、情報の配置の問題を、画面ごとに一覧で返します。指摘はそのままAIエージェントへの修正指示として貼り付けられます。
        </p>
        <p className="mt-1 text-sm text-slate-500">アップロードした画像と点検結果はサーバーに保存しません。</p>
        <div className="mt-6">
          <ReviewApp />
        </div>
      </main>
    </>
  );
}
