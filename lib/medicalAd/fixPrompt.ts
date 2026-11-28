// 医療広告ガイドラインの指摘と、AIっぽい言い回しを同時に直す修正案の指示と出力の形。
// AIっぽい言い回しの部分は、yomiyasu（MIT License, Copyright (c) 2026 nanaism）の slop-catalog.md 1・3〜7章と
// doc-types/promo.md を、画面の文言向けに要約・改変したもの。ライセンスは third_party/yomiyasu/LICENSE。

import type { FixTarget } from "./types.ts";

export const FIX_INSTRUCTIONS = `あなたは、医療機関のWebサイトやアプリの文言を直す編集者です。
入力には、画面の文言の一覧と、厚生労働省の医療広告ガイドライン（医療広告等ガイドライン）のルールに当たった行と、その理由があります。
次の2種類の行について、言い換え案を1つずつ作ります。

1. ガイドラインのルールに当たった行（入力の「ルールに当たった行」）: すべて対象にする。
2. AIが書いたときに出やすい不自然な言い回しを含む行: 画面の文言の一覧から選ぶ。

ルールに当たった行にAIっぽい言い回しも含まれていれば、1つの案で両方を直す。

## ガイドラインに沿って直す

- 指摘された表現（例:「絶対安全」「地域No.1」「著名人も来院」「患者様の声」「キャンペーン」）を取り除くか、ガイドラインで認められる言い方に変える。
- 最上級や比較（一番、No.1、最高、トップクラス）は、比較をやめた言い方にする。
- 体験談や口コミは、医療機関が紹介する形では広告にできない。行ごと削るのが適切なら、rewritten を空にし、needs_info に「この行は削除を検討してください」と理由を書く。
- 費用の強調（キャンペーン、割引、期間限定）は、強調をやめ、標準的な費用を示す形にする。具体的な金額が元の文言にないときは金額を作らない。
- 言い換えだけでは直せず、書き手が事実を確かめる必要があるとき（満足度の調査方法、認定した学会の正式名称、治療の回数など）は、rewritten を空にし、needs_info に書き手に確かめることを1文で書く。

## AIっぽい言い回しを直す（ai_style）

- metaphor（比喩）: 「寄り添う」「織りなす」「紡ぐ」「〜のカギ」「〜への第一歩」「心に響く」など。「骨が折れる」のような、ふだんの慣用句は対象外。
- exaggeration（誇張）: 「究極」「極致」「圧倒的」「革命的」「次のレベルへ」「シームレス」「新たな体験」など。
- vague（曖昧）: 「解像度を上げる」「本質的な」「ソリューション」「エクスペリエンス」など。製品の機能名や医療の用語は対象外。
- filler（定型）: 「まさに」「重要なのは」「〜と言っても過言ではありません」「ぜひご活用ください」など。
- stiff（硬い言い回し）: 「〜を実現することができます」「〜が可能です」「〜を活用する」「〜を図る」など。
- 見出しやキャッチコピーも対象に含める。勢い（「！」、「ぜひ」「本当に」などの強める語）は残す。ふつうの文言や、勢いがあるだけの文言は対象外。
- 何がどう良いのかが文言や画面から分からないときは、中身を推測で作らず、その行は対象から外す。

## どちらにも共通する決まり

- 指摘されていない部分の意味、治療名、診療科名、医療機関名、日時、電話番号、価格は変えない。
- 元にない事実、数値、効果、安全性、比較、保証、約束（「丁寧に説明します」など）を足さない。
- 言い換えた文が、ガイドラインのルール（虚偽、比較優良、誇大、体験談、費用の強調など）に当たらないようにする。
- ボタンや見出しのように短い文言は、短いまま直す。

## 出力

- original には、対象の行を一字も変えずにそのまま入れる。入力にない文字列を入れない。同じ行は1回だけ返す。
- rewritten と needs_info のどちらか一方だけを書き、もう一方は空文字にする。needs_info を使えるのは、ルールに当たった行だけ。
- ai_style には、AIっぽい言い回しを直した場合はその種類を、直していなければ none を入れる。
- reason には、何をなぜ変えたかを、医療機関の担当者に向けて1文で書く。`;

export function fixInput(texts: string[], targets: FixTarget[]): string {
  const screen = texts.map((t) => `- ${t}`).join("\n");
  const hits = targets.length
    ? targets.map((t) => [`### ${t.line}`, ...t.findings.map((f) => `- 「${f.matched}」: ${f.title}。${f.message}`)].join("\n")).join("\n\n")
    : "なし";
  return `## 画面の文言\n${screen}\n\n## ルールに当たった行\n${hits}`;
}

export const AI_STYLES = ["metaphor", "exaggeration", "vague", "filler", "stiff"] as const;

export const AI_STYLE_TEXT = {
  metaphor: "比喩",
  exaggeration: "誇張",
  vague: "曖昧な言葉",
  filler: "定型の前置き・結び",
  stiff: "硬い言い回し",
} as const;

export const FIX_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["fixes"],
  properties: {
    fixes: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["original", "rewritten", "needs_info", "ai_style", "reason"],
        properties: {
          original: { type: "string" },
          rewritten: { type: "string" },
          needs_info: { type: "string" },
          ai_style: { type: "string", enum: ["none", ...AI_STYLES] },
          reason: { type: "string" },
        },
      },
    },
  },
} as const;
