/**
 * 抽出用画像の前処理（クライアント側）。
 * Claude APIの画像上限（5MB）に収まるよう、大きい画像は縮小してJPEG化する。
 */
const MAX_EDGE_PX = 2200;
const PASS_THROUGH_BYTES = 4 * 1024 * 1024;
const ALLOWED_PASS_THROUGH = ["image/jpeg", "image/png", "image/webp"];

export async function prepareImageForExtract(file: File): Promise<Blob> {
  if (file.type === "application/pdf") return file;

  if (ALLOWED_PASS_THROUGH.includes(file.type) && file.size <= PASS_THROUGH_BYTES) {
    return file;
  }

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error(
      "この画像形式は読み込めませんでした。JPEGまたはPNGで撮影・保存し直してください。",
    );
  }

  const scale = Math.min(1, MAX_EDGE_PX / Math.max(bitmap.width, bitmap.height));
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("画像の変換に失敗しました。もう一度お試しください。");
  }
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", 0.85),
  );
  if (!blob) {
    throw new Error("画像の変換に失敗しました。もう一度お試しください。");
  }
  return blob;
}
