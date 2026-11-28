import type { ApiError, CrossReview, ProjectRules, ScreenReviewResponse } from "./review/types";
import type { RewriteResponse } from "./rewrite/types";

export class ClientError extends Error {
  constructor(public readonly code: string, message: string) {
    super(message);
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const FALLBACK: Record<number, string> = {
  413: "画像が大きすぎます。画面ごとに分けて撮り直してください。",
  500: "点検に失敗しました。時間をおいてお試しください。",
};

/**
 * 502・504・通信エラーのときだけ、2秒待って1回だけ再試行する（設計書 5章）。
 * サーバーは状態を持たないので、同じ画像を再送しても結果が二重に残ることはない。
 */
async function postWithRetry(url: string, init: () => RequestInit): Promise<unknown> {
  for (let attempt = 0; ; attempt++) {
    let res: Response;
    try {
      res = await fetch(url, init());
    } catch {
      if (attempt === 0) {
        await sleep(2000);
        continue;
      }
      throw new ClientError("network", "通信に失敗しました。接続を確認して、もう一度お試しください。");
    }
    if (res.ok) return res.json();
    const body = (await res.json().catch(() => null)) as ApiError | null;
    if ((res.status === 502 || res.status === 504) && attempt === 0) {
      await sleep(2000);
      continue;
    }
    throw new ClientError(
      body?.error?.code ?? `http_${res.status}`,
      body?.error?.message ?? FALLBACK[res.status] ?? "点検に失敗しました。もう一度お試しください。",
    );
  }
}

export function postReview(image: Blob, name: string, rules: ProjectRules | null) {
  return postWithRetry("/api/review", () => {
    const form = new FormData();
    form.append("image", image, name.replace(/\.[^.]+$/, "") + ".jpg");
    if (rules) form.append("projectRules", JSON.stringify(rules));
    return { method: "POST", body: form };
  }) as Promise<ScreenReviewResponse>;
}

export function postCross(screens: { name: string; texts: string[] }[]) {
  return postWithRetry("/api/cross", () => ({
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ screens }),
  })) as Promise<CrossReview>;
}

export function postRewrite(texts: string[], rules: ProjectRules | null, medicalAd: boolean) {
  return postWithRetry("/api/rewrite", () => ({
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ texts, projectRules: rules, medicalAd }),
  })) as Promise<RewriteResponse>;
}
