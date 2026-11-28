import { reviewScreen } from "@/lib/review";
import { Errors, errorResponse, logRequest } from "@/lib/review/errors";
import { parseProjectRules } from "@/lib/review/validate";

// Vercel Hobby の上限（300秒）より短く、OpenAI 呼び出しの打ち切り（50秒）より長くする。
// cacheComponents が有効なので runtime は書かない（Node.js ランタイムが既定）。
export const maxDuration = 60;

const MAX_BYTES = 4 * 1024 * 1024;
const TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);

export async function POST(request: Request) {
  const started = Date.now();
  try {
    let form: FormData;
    try {
      form = await request.formData();
    } catch {
      throw Errors.badRequest();
    }
    const image = form.get("image");
    if (!(image instanceof File) || image.size === 0) throw Errors.noImage();
    if (!TYPES.has(image.type)) throw Errors.unsupportedType();
    if (image.size > MAX_BYTES) throw Errors.tooLarge();
    const projectRules = parseProjectRules(form.get("projectRules"));

    const result = await reviewScreen(
      { bytes: Buffer.from(await image.arrayBuffer()), mime: image.type, name: image.name },
      projectRules,
    );
    logRequest("review", 200, started, { provider: result.provider });
    return Response.json(result);
  } catch (e) {
    return errorResponse(e, "review", started);
  }
}
