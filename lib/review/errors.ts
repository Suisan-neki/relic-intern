/** 利用者に見せる日本語のメッセージと、HTTP ステータスを持つエラー */
export class ReviewError extends Error {
  constructor(
    public readonly code: string,
    public readonly status: number,
    public readonly userMessage: string,
    cause?: unknown,
  ) {
    super(`${code}: ${userMessage}`, { cause });
  }
}

export const Errors = {
  badRequest: (msg = "送信内容を読み取れませんでした。ページを再読み込みしてお試しください。") =>
    new ReviewError("bad_request", 400, msg),
  noImage: () => new ReviewError("no_image", 400, "画像が選ばれていません。"),
  unsupportedType: () => new ReviewError("unsupported_type", 400, "PNG、JPEG、WebPの画像を選んでください。"),
  tooLarge: () => new ReviewError("too_large", 413, "画像が大きすぎます。画面ごとに分けて撮り直してください。"),
  notConfigured: (cause?: unknown) =>
    new ReviewError("not_configured", 500, "サーバーの設定が不足しているため点検できません。管理者に連絡してください。", cause),
  upstreamFailed: (cause?: unknown) =>
    new ReviewError("upstream_failed", 502, "点検に失敗しました。もう一度お試しください。", cause),
  upstreamTimeout: (cause?: unknown) =>
    new ReviewError("upstream_timeout", 504, "点検に時間がかかりすぎたため中断しました。もう一度お試しください。", cause),
};

export function toReviewError(e: unknown): ReviewError {
  if (e instanceof ReviewError) return e;
  return Errors.upstreamFailed(e);
}

/** サーバーログには、画像や文言を含めず、ステータスと所要時間とエラーコードだけを出す */
export function logRequest(route: string, status: number, startedAt: number, extra: Record<string, string> = {}) {
  console.info(JSON.stringify({ route, status, ms: Date.now() - startedAt, ...extra }));
}

export function errorResponse(e: unknown, route: string, startedAt: number) {
  const err = toReviewError(e);
  const cause = err.cause instanceof Error ? err.cause.constructor.name : undefined;
  logRequest(route, err.status, startedAt, { code: err.code, ...(cause ? { cause } : {}) });
  return Response.json({ error: { code: err.code, message: err.userMessage } }, { status: err.status });
}
