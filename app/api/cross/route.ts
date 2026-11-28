import { crossCheck } from "@/lib/review";
import { Errors, errorResponse, logRequest } from "@/lib/review/errors";

export const maxDuration = 60;

const MAX_SCREENS = 20;
const MAX_TEXTS = 300;
const MAX_LEN = 500;

function parseScreens(body: unknown): { name: string; texts: string[] }[] {
  if (typeof body !== "object" || body === null || !Array.isArray((body as { screens?: unknown }).screens)) {
    throw Errors.badRequest();
  }
  const screens = (body as { screens: unknown[] }).screens;
  if (screens.length < 2 || screens.length > MAX_SCREENS) throw Errors.badRequest("画面は2枚から20枚まで送れます。");
  return screens.map((s) => {
    const o = s as { name?: unknown; texts?: unknown };
    if (typeof o?.name !== "string" || !Array.isArray(o.texts)) throw Errors.badRequest();
    return {
      name: o.name.slice(0, 200),
      texts: o.texts.filter((t): t is string => typeof t === "string").slice(0, MAX_TEXTS).map((t) => t.slice(0, MAX_LEN)),
    };
  });
}

export async function POST(request: Request) {
  const started = Date.now();
  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      throw Errors.badRequest();
    }
    const result = await crossCheck(parseScreens(body));
    logRequest("cross", 200, started);
    return Response.json(result);
  } catch (e) {
    return errorResponse(e, "cross", started);
  }
}
