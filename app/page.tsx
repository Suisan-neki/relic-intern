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
        <p className="mt-2 max-w-3xl text-slate-600">
          医療機関のWebサイトやアプリの画面から、医療広告ガイドラインで問題になりやすい表現（「絶対安全」「地域No.1」、体験談、自由診療の費用やリスクの書き漏れなど）を画面ごとに見つけます。指摘にはガイドラインの章とページを示します。修正案では、ガイドラインに当たる表現と、AIで書いた文章に出やすい言い回し（「寄り添う」「シームレスな体験」など）を同時に直します。
        </p>
        <p className="mt-1 max-w-3xl text-sm text-slate-500">
          ルールの根拠:{" "}
          {medicalAdRulePack.basedOn.map((b) => (
            <a key={b.url} href={b.url} target="_blank" rel="noopener noreferrer" className="underline hover:text-blue-700">
              医療広告等ガイドライン（{b.revision}）
            </a>
          ))}
          。指摘は問題になりやすい表現の候補で、違反かどうかの判断や法的な助言ではありません。アップロードした画像と点検結果はサーバーに保存しません。
        </p>
        <div className="mt-6">
          <ReviewApp />
        </div>
      </main>
    </>
  );
}
