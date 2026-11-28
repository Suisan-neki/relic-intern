import { rewriteWithOpenAI } from "@/lib/review/providers/openai";
import { Errors, errorResponse, logRequest } from "@/lib/review/errors";
import { parseProjectRules } from "@/lib/review/validate";
import { filterSuggestions } from "@/lib/rewrite/filter";

// /api/review と同じく、OpenAI 呼び出しの打ち切り（50秒）より長くする
export const maxDuration = 60;

const MAX_TEXTS = 300;
const MAX_LEN = 500;

/**
 * 点検済みの画面の書き起こし（texts）から、AIっぽい言い回しの書き直し案を返す。
 * 案はプロジェクトのルールと、オンなら医療広告ガイドラインのルールで再検査してから返す。
 * 文言はログに出さない。
 */
export async function POST(request: Request) {
  const started = Date.now();
  try {
    let body: { texts?: unknown; projectRules?: unknown; medicalAd?: unknown };
    try {
      body = await request.json();
    } catch {
      throw Errors.badRequest();
    }
    if (!Array.isArray(body?.texts)) throw Errors.badRequest();
    const texts = [...new Set(body.texts.filter((t): t is string => typeof t === "string" && t.trim() !== ""))]
      .slice(0, MAX_TEXTS)
      .map((t) => t.slice(0, MAX_LEN));
    const projectRules = parseProjectRules(body.projectRules == null ? null : JSON.stringify(body.projectRules));
    const medicalAd = body.medicalAd === true;

    const result = texts.length
      ? filterSuggestions(await rewriteWithOpenAI(texts), texts, { projectRules, medicalAd })
      : { suggestions: [], blocked: [] };
    logRequest("rewrite", 200, started);
    return Response.json(result);
  } catch (e) {
    return errorResponse(e, "rewrite", started);
  }
}
