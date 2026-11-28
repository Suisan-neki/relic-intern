# ShotReview

スクリーンショットから、AIとの開発で残りやすい文言、分かりにくい文言、情報の配置の問題を画面ごとに点検する Web アプリです。仕様は `docs/設計書.md` にあります。

## 起動

```bash
npm install
cp .env.example .env.local   # 値を入れる
npm run dev -- -p 3100
```

## 確認

```bash
npm run lint
npm run build
npm test   # 医療広告ガイドラインのルールのテスト
BASE_URL=http://localhost:3100 node e2e/run.mjs   # ブラウザでの操作検証（Playwright が必要。サーバーは NEXT_PUBLIC_FREE_LIMIT=20 を付けて起動する）
```

精度の評価は `eval/` の Python スクリプトで行います（`docs/設計書.md` の13章）。

## レビュー方式

点検はサーバーから OpenAI の Responses API を直接呼びます（`OPENAI_MODEL`、既定は gpt-6.2-sol）。画像と点検結果はサーバーに保存しません。

## 医療広告ガイドラインのチェック

画面の「医療広告ガイドラインでも点検する」をオンにすると、点検で書き起こした文言を、厚生労働省の医療広告等ガイドライン（令和8年3月30日最終改正）に基づくルールでも判定します。判定はAIを使わずブラウザで行うので、同じ文言なら毎回同じ結果になり、追加の費用もかかりません。ルールは `lib/medicalAd/rules.ts` にあり、各ルールにガイドラインの章とページを書いています。デモ用の画面は `samples/medical/clinic_ad.jpg` です。

指摘は表現の候補で、違反かどうかの判断や法的な助言ではありません。

## ログイン

Google と GitHub のログインは準備中で、ボタンは押せません。「ゲストとして使う」から利用します。プロジェクトのルールと点検枚数はブラウザにだけ保存します。
