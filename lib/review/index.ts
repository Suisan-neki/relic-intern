import { checkTerms } from "./termCheck";
import { crossWithOpenAI, reviewWithOpenAI } from "./providers/openai";
import type { ImageInput } from "./providers/types";
import type { CrossReview, Finding, ProjectRules, Provider, ScreenReviewResponse } from "./types";

const ORDER: Record<Finding["severity"], number> = { high: 0, medium: 1, low: 2 };

const PROVIDER: Provider = "openai";

/** 画面1枚を点検する。OpenAI の結果に文字列照合の指摘を足し、重要度の順に並べる */
export async function reviewScreen(image: ImageInput, pr: ProjectRules | null): Promise<ScreenReviewResponse> {
  const started = Date.now();
  const review = await reviewWithOpenAI(image, pr);
  const findings = [...review.findings, ...checkTerms(review.texts, pr)].sort(
    (a, b) => ORDER[a.severity] - ORDER[b.severity],
  );
  return { ...review, findings, provider: PROVIDER, elapsed_ms: Date.now() - started };
}

/** 画面をまたいだ表記ゆれ。画像は送らず、書き起こしだけを送る */
export async function crossCheck(screens: { name: string; texts: string[] }[]): Promise<CrossReview> {
  return crossWithOpenAI(screens);
}
