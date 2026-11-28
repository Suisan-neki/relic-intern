@AGENTS.md

# CLAUDE.md

スクリーンショットから画面の文言と情報配置を点検するWebアプリ。仕様は `docs/設計書.md` が正本で、実装はその12章の順番で進める。

## 守ること

- `review/` 以下（ルール、プロンプト、スキーマ）は事前評価済みの正本。内容を変えない。変える必要があれば理由を書いて人に相談する
- OpenAI の API キーはサーバー側（Route Handler）だけで使う。`NEXT_PUBLIC_` を付けない。クライアントのコードからキーを参照しない
- 画像、書き起こし（texts）、指摘（findings）をファイル、DB、ログに書かない。ログに出すのは status、所要時間、エラーコードだけ
- 画像の送信に Server Actions を使わない（本文の既定上限が1MB）。Route Handler を使う
- 画面の文言は、このアプリ自身の点検ルール（`review/rules.json`）に従う。開発中の言葉、「※未確認」などの注記、ダミーデータ、「このセクションでは〜」のような画面の自己説明を書かない
- 1ステップ終わるごとに、設計書の完了条件を実際に確かめてから報告する。確かめていないことを完了と書かない
- git の push はしない（人が判断する）

## コマンド

- 開発サーバー: `npm run dev`
- 確認: `npm run lint` と `npm run build`
- API の確認: `curl -F image=@samples/01_reserve_home.jpg localhost:3000/api/review`
- 精度の評価: `cd eval && python3 run_eval.py --model gpt-6.2-sol --prompt v3 --texts --no-examples --shots ../samples --tag <名前>`

## 技術

- Next.js 16（App Router）、TypeScript、Tailwind CSS
- OpenAI Node SDK（`openai`）の Responses API。構造化出力は `text.format` に json_schema（strict）
- 状態管理は React の state と localStorage だけ。追加のライブラリは必要になってから入れる
