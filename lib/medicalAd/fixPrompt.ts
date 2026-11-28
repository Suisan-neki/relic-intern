// 医療広告ガイドラインの指摘に対する修正案を作る指示と出力の形

import type { FixTarget } from "./types.ts";

export const FIX_INSTRUCTIONS = `あなたは、医療機関のWebサイトやアプリの文言を、厚生労働省の医療広告ガイドライン（医療広告等ガイドライン）に沿って直す編集者です。
入力には、画面の文言の一覧と、ガイドラインのルールに当たった行と、その理由があります。
当たった行ごとに、ガイドラインに沿った言い換え案を1つ作ります。

## 言い換え方

- 指摘された表現（例:「絶対安全」「地域No.1」「著名人も来院」「患者様の声」「キャンペーン」）を取り除くか、ガイドラインで認められる言い方に変える。
- 指摘されていない部分の意味、治療名、診療科名、医療機関名、日時、電話番号は変えない。
- 元にない事実、数値、効果、安全性、比較、保証を足さない。「〜に努めています」「丁寧に説明します」のような、元の文言にない約束も足さない。
- 最上級や比較（一番、No.1、最高、トップクラス）は、比較をやめた言い方にする。
- 体験談や口コミは、医療機関が紹介する形では広告にできない。行ごと削るのが適切なら、rewritten を空にし、needs_info に「この行は削除を検討してください」と理由を書く。
- 費用の強調（キャンペーン、割引、期間限定）は、強調をやめ、標準的な費用を示す形にする。具体的な金額が元の文言にないときは金額を作らない。
- 言い換えだけでは直せず、書き手が事実を確かめる必要があるとき（満足度の調査方法、認定した学会の正式名称、治療の回数など）は、rewritten を空にし、needs_info に書き手に確かめることを1文で書く。
- 言い換えた文が、ほかのガイドラインのルール（虚偽、比較優良、誇大、体験談、費用の強調など）に当たらないようにする。

## 出力

- original には、当たった行を一字も変えずにそのまま入れる。当たった行以外は返さない。
- rewritten と needs_info のどちらか一方だけを書き、もう一方は空文字にする。
- reason には、どの表現をなぜ変えたかを、医療機関の担当者に向けて1文で書く。`;

export function fixInput(texts: string[], targets: FixTarget[]): string {
  const screen = texts.map((t) => `- ${t}`).join("\n");
  const hits = targets
    .map((t) => [`### ${t.line}`, ...t.findings.map((f) => `- 「${f.matched}」: ${f.title}。${f.message}`)].join("\n"))
    .join("\n\n");
  return `## 画面の文言\n${screen}\n\n## ルールに当たった行\n${hits}`;
}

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
        required: ["original", "rewritten", "needs_info", "reason"],
        properties: {
          original: { type: "string" },
          rewritten: { type: "string" },
          needs_info: { type: "string" },
          reason: { type: "string" },
        },
      },
    },
  },
} as const;
