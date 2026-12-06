// Turns a chosen file into a small JPEG data URL, in the browser. Not pure:
// it decodes the image and draws it on a canvas. The size rules are in photo.ts.

import {
  PHOTO_MAX_BYTES,
  PHOTO_MAX_SIDE,
  PHOTO_QUALITY,
  dataUrlBytes,
  fitWithin,
  isImageType,
} from "@/lib/photo";

export type PhotoResult = { ok: true; dataUrl: string } | { ok: false; reason: string };

export const NOT_AN_IMAGE = "That file isn't an image. Choose a JPEG, PNG or similar photo.";
export const UNREADABLE = "That image couldn't be opened. Try another photo.";
export const STILL_TOO_LARGE = "That photo is still too large after resizing. Try a smaller one.";

/** Loads an image file into something a canvas can draw, with its size. */
async function decode(file: File): Promise<{ source: CanvasImageSource; width: number; height: number; done(): void }> {
  if (typeof createImageBitmap === "function") {
    const bitmap = await createImageBitmap(file);
    return { source: bitmap, width: bitmap.width, height: bitmap.height, done: () => bitmap.close() };
  }
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.src = url;
  await img.decode();
  return { source: img, width: img.naturalWidth, height: img.naturalHeight, done: () => URL.revokeObjectURL(url) };
}

/**
 * Downscales an image file to at most PHOTO_MAX_SIDE on its long side and
 * re-encodes it as a JPEG. Refuses files that are not images, cannot be
 * decoded, or are still over PHOTO_MAX_BYTES afterwards.
 */
export async function resizePhoto(file: File): Promise<PhotoResult> {
  if (!isImageType(file.type)) return { ok: false, reason: NOT_AN_IMAGE };

  let decoded;
  try {
    decoded = await decode(file);
  } catch {
    return { ok: false, reason: UNREADABLE };
  }

  try {
    const { width, height } = fitWithin(decoded.width, decoded.height, PHOTO_MAX_SIDE);
    if (width === 0) return { ok: false, reason: UNREADABLE };
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) return { ok: false, reason: UNREADABLE };
    // JPEG has no transparency: put see-through parts on white, not black.
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, width, height);
    context.drawImage(decoded.source, 0, 0, width, height);
    const dataUrl = canvas.toDataURL("image/jpeg", PHOTO_QUALITY);
    if (!dataUrl.startsWith("data:image/")) return { ok: false, reason: UNREADABLE };
    if (dataUrlBytes(dataUrl) > PHOTO_MAX_BYTES) return { ok: false, reason: STILL_TOO_LARGE };
    return { ok: true, dataUrl };
  } finally {
    decoded.done();
  }
}
