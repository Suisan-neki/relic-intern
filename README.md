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
BASE_URL=http://localhost:3100 node e2e/run.mjs   # ブラウザでの操作検証（Playwright が必要。サーバーは NEXT_PUBLIC_FREE_LIMIT=20 を付けて起動する）
```

精度の評価は `eval/` の Python スクリプトで行います（`docs/設計書.md` の13章）。

## レビュー方式

点検はサーバーから OpenAI の Responses API を直接呼びます（`OPENAI_MODEL`、既定は gpt-6.2-sol）。画像と点検結果はサーバーに保存しません。
