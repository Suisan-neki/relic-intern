import OpenAI, { APIConnectionTimeoutError, APIError } from "openai";
import { Errors, ReviewError } from "../errors";
import {
  CROSS_SCHEMA,
  SCREEN_SCHEMA,
  SCREEN_USER_TEXT,
  crossInput,
  crossInstructions,
  screenInstructions,
} from "../prompt";
import { parseCrossReview, parseScreenReview } from "../validate";
import { REWRITE_INSTRUCTIONS, REWRITE_SCHEMA, REWRITE_USER_PREFIX } from "@/lib/rewrite/prompt";
import { parseSuggestions } from "@/lib/rewrite/filter";
import type { RewriteSuggestion } from "@/lib/rewrite/types";
import type { CrossReview, ProjectRules, ScreenReview } from "../types";
import type { ImageInput } from "./types";

/** Route Handler の maxDuration（60秒）より短くし、タイムアウトを自分で 504 として返せるようにする */
export const UPSTREAM_TIMEOUT_MS = 50_000;

let client: OpenAI | null = null;
function getClient(): OpenAI {
  if (!process.env.OPENAI_API_KEY) throw Errors.notConfigured(new Error("OPENAI_API_KEY is missing"));
  // 再試行はブラウザ側で1回だけ行う（設計書 5章）ので、SDK の自動再試行は切る
  client ??= new OpenAI({ timeout: UPSTREAM_TIMEOUT_MS, maxRetries: 0 });
  return client;
}

const model = () => process.env.OPENAI_MODEL || "gpt-6.2-sol";

function mapError(e: unknown): ReviewError {
  if (e instanceof ReviewError) return e;
  if (e instanceof APIConnectionTimeoutError) return Errors.upstreamTimeout(e);
  if (e instanceof APIError && (e.status === 401 || e.status === 403)) return Errors.notConfigured(e);
  return Errors.upstreamFailed(e);
}

export async function reviewWithOpenAI(image: ImageInput, pr: ProjectRules | null): Promise<ScreenReview> {
  try {
    const resp = await getClient().responses.create({
      model: model(),
      instructions: screenInstructions(pr),
      reasoning: { effort: "low" },
      input: [
        {
          role: "user",
          content: [
            { type: "input_text", text: SCREEN_USER_TEXT },
            {
              type: "input_image",
              image_url: `data:${image.mime};base64,${image.bytes.toString("base64")}`,
              detail: "high",
            },
          ],
        },
      ],
      text: { format: { type: "json_schema", name: "screen_review", schema: SCREEN_SCHEMA, strict: true } },
    });
    return parseScreenReview(resp.output_text);
  } catch (e) {
    throw mapError(e);
  }
}

export async function crossWithOpenAI(screens: { name: string; texts: string[] }[]): Promise<CrossReview> {
  try {
    const resp = await getClient().responses.create({
      model: model(),
      instructions: crossInstructions(),
      reasoning: { effort: "low" },
      input: crossInput(screens),
      text: { format: { type: "json_schema", name: "cross_review", schema: CROSS_SCHEMA, strict: true } },
    });
    return parseCrossReview(resp.output_text);
  } catch (e) {
    throw mapError(e);
  }
}

/** AIっぽい言い回しの書き直し案。画像は送らず、書き起こしだけを送る */
export async function rewriteWithOpenAI(texts: string[]): Promise<RewriteSuggestion[]> {
  try {
    const resp = await getClient().responses.create({
      model: model(),
      instructions: REWRITE_INSTRUCTIONS,
      reasoning: { effort: "medium" },
      input: REWRITE_USER_PREFIX + texts.join("\n"),
      text: { format: { type: "json_schema", name: "rewrite", schema: REWRITE_SCHEMA as unknown as Record<string, unknown>, strict: true } },
    });
    const parsed = parseSuggestions(resp.output_text);
    if (!parsed) throw Errors.upstreamFailed(new Error("invalid rewrite shape"));
    return parsed;
  } catch (e) {
    throw mapError(e);
  }
}
