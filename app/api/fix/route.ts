import { fixWithOpenAI } from "@/lib/review/providers/openai";
import { Errors, errorResponse, logRequest } from "@/lib/review/errors";
import { parseProjectRules } from "@/lib/review/validate";
import { filterFixes, fixTargets } from "@/lib/medicalAd/fix";

// /api/review と同じく、OpenAI 呼び出しの打ち切り（50秒）より長くする
export const maxDuration = 60;

const MAX_TEXTS = 300;
const MAX_LEN = 500;

/**
 * 点検済みの画面の書き起こし（texts）から、医療広告ガイドラインの表現のルールに当たった行と、
 * AIっぽい言い回しの行について、両方を同時に直す修正案を返す。
 * 対象の行はサーバーがルールで選ぶ（ブラウザから送られた指摘は使わない）。案はルールで再検査してから返す。
 * 文言はログに出さない。
 */
export async function POST(request: Request) {
  const started = Date.now();
  try {
    let body: { texts?: unknown; projectRules?: unknown };
    try {
      body = await request.json();
    } catch {
      throw Errors.badRequest();
    }
    if (!Array.isArray(body?.texts)) throw Errors.badRequest();
    const texts = body.texts
      .filter((t): t is string => typeof t === "string" && t.trim() !== "")
      .slice(0, MAX_TEXTS)
      .map((t) => t.slice(0, MAX_LEN));
    const projectRules = parseProjectRules(body.projectRules == null ? null : JSON.stringify(body.projectRules));

    // 医療広告のルールに当たった行はサーバーがルールで選ぶ。AIっぽい言い回しの行は AI が画面の文言から選ぶ
    const targets = fixTargets(texts);
    const result = texts.length
      ? filterFixes(await fixWithOpenAI(texts, targets), texts, targets, projectRules)
      : { suggestions: [], needsInfo: [], blocked: [] };
    logRequest("fix", 200, started, { targets: String(targets.length) });
    return Response.json(result);
  } catch (e) {
    return errorResponse(e, "fix", started);
  }
}
