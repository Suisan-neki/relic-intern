// デモ用のHTTPサーバー（Node標準のhttpモジュールのみ使用）
//
// POST /api/check   画面ごとのテキストまたは画像を受け取り、ルールで判定した結果を返す
// GET  /api/rules   ルールパックの版と根拠を返す
// GET  /api/samples デモ用のサンプル画面を返す
//
// 受け取った画像はメモリ上で文字起こしに使うだけで、保存しない

import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import { check } from "./engine.ts";
import { extractText, OcrError, OCR_MODEL } from "./ocr.ts";
import { medicalAdRulePack as pack } from "./rules/medical-ad.ts";

const PORT = Number(process.env.PORT ?? 3000);
const ROOT = join(import.meta.dirname, "..");
const MAX_BODY_BYTES = 30 * 1024 * 1024;
const MAX_SCREENS = 10;
const MAX_TEXT_CHARS = 20_000;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const IMAGE_DATA_URL = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/;

interface ScreenInput {
  name?: unknown;
  text?: unknown;
  image?: unknown;
}

class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function sendJson(res: ServerResponse, status: number, data: unknown) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  res.end(JSON.stringify(data));
}

async function readBody(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += (chunk as Buffer).length;
    if (size > MAX_BODY_BYTES) throw new HttpError(413, "送信データが大きすぎます。");
    chunks.push(chunk as Buffer);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw new HttpError(400, "JSONとして読めません。");
  }
}

function packInfo() {
  return {
    id: pack.id,
    name: pack.name,
    version: pack.version,
    basedOn: pack.basedOn,
    disclaimer: pack.disclaimer,
    ruleCount: pack.rules.length,
  };
}

async function checkScreen(input: ScreenInput, i: number) {
  const name = typeof input.name === "string" && input.name.trim() ? input.name.trim().slice(0, 100) : `画面${i + 1}`;
  try {
    let text: string;
    let source: "text" | "image";
    if (typeof input.text === "string" && input.text.trim()) {
      if (input.text.length > MAX_TEXT_CHARS) throw new HttpError(400, `テキストは${MAX_TEXT_CHARS}文字までです。`);
      text = input.text;
      source = "text";
    } else if (typeof input.image === "string") {
      const m = IMAGE_DATA_URL.exec(input.image);
      if (!m) throw new HttpError(400, "画像はPNG、JPEG、WebPのいずれかにしてください。");
      if (Buffer.byteLength(m[2], "base64") > MAX_IMAGE_BYTES) throw new HttpError(400, "画像は1枚5MBまでです。");
      text = await extractText(input.image);
      source = "image";
    } else {
      throw new HttpError(400, "テキストか画像のどちらかを指定してください。");
    }
    const findings = check(text, pack);
    return { name, source, text, findings, error: null };
  } catch (e) {
    // 1画面の失敗で全体を失敗させず、その画面だけエラーとして返す
    const message = e instanceof HttpError || e instanceof OcrError ? e.message : "判定中にエラーが発生しました。";
    if (!(e instanceof HttpError || e instanceof OcrError)) console.error(e);
    return { name, source: null, text: "", findings: [], error: message };
  }
}

async function handleCheck(req: IncomingMessage, res: ServerResponse) {
  const body = (await readBody(req)) as { screens?: unknown };
  if (!Array.isArray(body.screens) || body.screens.length === 0) throw new HttpError(400, "screens に画面を1つ以上指定してください。");
  if (body.screens.length > MAX_SCREENS) throw new HttpError(400, `一度にチェックできるのは${MAX_SCREENS}画面までです。`);

  const results = await Promise.all((body.screens as ScreenInput[]).map((s, i) => checkScreen(s ?? {}, i)));
  const summary = {
    screens: results.length,
    high: results.reduce((n, r) => n + r.findings.filter((f) => f.severity === "high").length, 0),
    review: results.reduce((n, r) => n + r.findings.filter((f) => f.severity === "review").length, 0),
    errors: results.filter((r) => r.error).length,
  };
  sendJson(res, 200, { pack: packInfo(), ocrModel: OCR_MODEL, checkedAt: new Date().toISOString(), summary, results });
}

async function handleSamples(res: ServerResponse) {
  const dir = join(ROOT, "samples");
  const files = (await readdir(dir)).filter((f) => f.endsWith(".txt")).sort();
  const samples = await Promise.all(
    files.map(async (f) => {
      const [title, ...rest] = (await readFile(join(dir, f), "utf8")).split("\n");
      return { name: title.replace(/^#\s*/, ""), text: rest.join("\n").trim() };
    }),
  );
  sendJson(res, 200, { samples });
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", "http://localhost");
  try {
    if (req.method === "GET" && url.pathname === "/") {
      const html = await readFile(join(ROOT, "public", "index.html"));
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(html);
    } else if (req.method === "GET" && url.pathname === "/api/rules") {
      sendJson(res, 200, { pack: packInfo(), rules: pack.rules.map(({ id, category, severity, title, reference }) => ({ id, category, severity, title, reference })) });
    } else if (req.method === "GET" && url.pathname === "/api/samples") {
      await handleSamples(res);
    } else if (req.method === "POST" && url.pathname === "/api/check") {
      await handleCheck(req, res);
    } else {
      sendJson(res, 404, { error: "見つかりません。" });
    }
  } catch (e) {
    if (e instanceof HttpError) return sendJson(res, e.status, { error: e.message });
    console.error(e);
    sendJson(res, 500, { error: "サーバーでエラーが発生しました。" });
  }
});

server.listen(PORT, () => {
  console.log(`http://localhost:${PORT} で起動しました（ルールパック ${pack.name} v${pack.version}、OCRモデル ${OCR_MODEL}）`);
});
