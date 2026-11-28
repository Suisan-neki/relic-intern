// スクリーンショットから画面の文字を取り出す
// AIには文字起こしだけをさせ、違反かどうかの判断はさせない（判断は engine.ts のルールで行う）
// 画像はこの関数の中でAPIに送るだけで、ディスクには保存しない

export const OCR_MODEL = process.env.OCR_MODEL ?? "gpt-6.2-sol";
const OPENAI_BASE_URL = process.env.OPENAI_BASE_URL ?? "https://api.openai.com/v1";
const TIMEOUT_MS = 60_000;

const PROMPT = [
  "この画像はWebサイトやアプリの画面のスクリーンショットです。",
  "画面に表示されている文字を、上から順にすべてそのまま書き出してください。",
  "要約、言い換え、翻訳、説明の追加はしないでください。",
  "注釈や小さな文字も省略しないでください。文字がない場合は何も出力しないでください。",
].join("\n");

export class OcrError extends Error {}

interface ResponsesOutput {
  output?: { type: string; content?: { type: string; text?: string }[] }[];
  error?: { message?: string };
}

export async function extractText(imageDataUrl: string): Promise<string> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new OcrError("OPENAI_API_KEY が設定されていないため、画像からの文字起こしは使えません。テキスト入力を使ってください。");

  const res = await fetch(`${OPENAI_BASE_URL}/responses`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
    signal: AbortSignal.timeout(TIMEOUT_MS),
    body: JSON.stringify({
      model: OCR_MODEL,
      // 画像や結果をOpenAI側に保存させない
      store: false,
      input: [
        {
          role: "user",
          content: [
            { type: "input_text", text: PROMPT },
            { type: "input_image", image_url: imageDataUrl },
          ],
        },
      ],
    }),
  });

  const body = (await res.json().catch(() => ({}))) as ResponsesOutput;
  if (!res.ok) throw new OcrError(`文字起こしに失敗しました（HTTP ${res.status}）: ${body.error?.message ?? "不明なエラー"}`);

  return (body.output ?? [])
    .filter((o) => o.type === "message")
    .flatMap((o) => o.content ?? [])
    .filter((c) => c.type === "output_text" && typeof c.text === "string")
    .map((c) => c.text)
    .join("\n")
    .trim();
}
