import { SiteHeader } from "@/components/SiteHeader";
import { medicalAdRulePack } from "@/lib/medicalAd/rules";
import { SITE_TAGLINE } from "@/lib/site";
import { ReviewApp } from "./ReviewApp";

export default function Home() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">{SITE_TAGLINE}</h1>
        <p className="mt-2 text-slate-600">スクリーンショットから、医療広告ガイドラインに当たる表現とAIっぽい言い回しを見つけて直します。</p>
        <div className="mt-6">
          <ReviewApp />
        </div>
      </main>
      <footer className="border-t border-slate-200">
        <p className="mx-auto max-w-6xl px-4 py-4 text-xs leading-relaxed text-slate-500">
          ルールの根拠:{" "}
          {medicalAdRulePack.basedOn.map((b) => (
            <a key={b.url} href={b.url} target="_blank" rel="noopener noreferrer" className="underline hover:text-blue-700">
              医療広告等ガイドライン（{b.revision}）
            </a>
          ))}
          。指摘は問題になりやすい表現の候補で、違反かどうかの判断や法的な助言ではありません。アップロードした画像と点検結果はサーバーに保存しません。
        </p>
      </footer>
    </>
  );
}
