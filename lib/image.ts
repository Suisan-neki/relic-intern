export const ACCEPT_TYPES = ["image/png", "image/jpeg", "image/webp"];
const MAX_ORIGINAL_BYTES = 10 * 1024 * 1024;
const MAX_WIDTH = 1280;
const TALL_HEIGHT = 4000;

export class ImageError extends Error {}

export type PreparedImage = { blob: Blob; width: number; height: number; tall: boolean };

/** 幅1280pxを超える画像を縮小し、JPEG（品質0.8）に変換する。設計書 4章 */
export async function prepareImage(file: File): Promise<PreparedImage> {
  if (!ACCEPT_TYPES.includes(file.type)) throw new ImageError("PNG、JPEG、WebPの画像を選んでください。");
  if (file.size > MAX_ORIGINAL_BYTES) throw new ImageError("10MBを超える画像は点検できません。画面ごとに分けて撮り直してください。");

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new ImageError("画像を読み込めませんでした。別の形式で保存し直してください。");
  }
  const scale = Math.min(1, MAX_WIDTH / bitmap.width);
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new ImageError("この端末では画像を縮小できませんでした。");
  ctx.fillStyle = "#ffffff"; // 透過PNGの背景を白にする
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.8));
  if (!blob) throw new ImageError("画像が大きすぎて縮小できませんでした。画面ごとに分けて撮り直してください。");
  return { blob, width, height, tall: height > TALL_HEIGHT };
}
