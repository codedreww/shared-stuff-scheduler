// Sizing rules for item photos. Pure: no DOM, no canvas, no storage.
// The canvas work that uses these lives in photo-resize.ts.

/** The longest side of a saved photo, in pixels. */
export const PHOTO_MAX_SIDE = 960;
/** JPEG quality used when re-encoding. */
export const PHOTO_QUALITY = 0.8;
/** A resized photo larger than this is refused, to keep localStorage usable. */
export const PHOTO_MAX_BYTES = 400 * 1024;

/**
 * Width and height that fit inside `max` × `max`, keeping the aspect ratio.
 * Never enlarges, always whole pixels, never smaller than 1.
 */
export function fitWithin(width: number, height: number, max: number): { width: number; height: number } {
  if (!(width > 0) || !(height > 0)) return { width: 0, height: 0 };
  const scale = Math.min(1, max / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

/** How many bytes the image inside a base64 data URL takes up once decoded. */
export function dataUrlBytes(dataUrl: string): number {
  const comma = dataUrl.indexOf(",");
  const base64 = comma === -1 ? "" : dataUrl.slice(comma + 1);
  const padding = base64.endsWith("==") ? 2 : base64.endsWith("=") ? 1 : 0;
  return Math.floor((base64.length * 3) / 4) - padding;
}

/** True for a MIME type the browser can treat as an image ("image/png", …). */
export function isImageType(type: string): boolean {
  return type.startsWith("image/");
}

/** True for a value that may be stored as an item photo. */
export function isPhotoDataUrl(value: unknown): value is string {
  return typeof value === "string" && value.startsWith("data:image/");
}
