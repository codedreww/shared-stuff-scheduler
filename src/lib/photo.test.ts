import { describe, expect, it } from "vitest";

import { dataUrlBytes, fitWithin, isImageType, isItemPhoto, isPhotoDataUrl } from "@/lib/photo";

describe("fitWithin", () => {
  it("shrinks a landscape photo so its width is the maximum", () => {
    expect(fitWithin(4000, 3000, 960)).toEqual({ width: 960, height: 720 });
  });

  it("shrinks a portrait photo so its height is the maximum", () => {
    expect(fitWithin(3024, 4032, 960)).toEqual({ width: 720, height: 960 });
  });

  it("never enlarges a small photo", () => {
    expect(fitWithin(640, 480, 960)).toEqual({ width: 640, height: 480 });
  });

  it("rounds to whole pixels and keeps at least one", () => {
    expect(fitWithin(1000, 333, 960)).toEqual({ width: 960, height: 320 });
    expect(fitWithin(10000, 1, 960)).toEqual({ width: 960, height: 1 });
  });

  it("returns zero for an image with no size", () => {
    expect(fitWithin(0, 100, 960)).toEqual({ width: 0, height: 0 });
  });
});

describe("dataUrlBytes", () => {
  it("counts decoded bytes, allowing for padding", () => {
    expect(dataUrlBytes("data:image/jpeg;base64,QUJD")).toBe(3); // "ABC"
    expect(dataUrlBytes("data:image/jpeg;base64,QUI=")).toBe(2); // "AB"
    expect(dataUrlBytes("data:image/jpeg;base64,QQ==")).toBe(1); // "A"
  });
});

describe("image checks", () => {
  it("accepts image types and rejects others", () => {
    expect(isImageType("image/png")).toBe(true);
    expect(isImageType("application/pdf")).toBe(false);
    expect(isImageType("")).toBe(false);
  });

  it("only treats image data URLs as photos", () => {
    expect(isPhotoDataUrl("data:image/jpeg;base64,QUJD")).toBe(true);
    expect(isPhotoDataUrl("data:text/html;base64,QUJD")).toBe(false);
    expect(isPhotoDataUrl("https://example.com/a.jpg")).toBe(false);
    expect(isPhotoDataUrl(42)).toBe(false);
  });

  it("accepts uploaded photos and the shipped example photos, nothing else", () => {
    expect(isItemPhoto("data:image/jpeg;base64,QUJD")).toBe(true);
    expect(isItemPhoto("/items/ford-f150.jpg")).toBe(true);
    expect(isItemPhoto("https://example.com/items/a.jpg")).toBe(false);
    expect(isItemPhoto("/items/../secret.jpg")).toBe(false);
    expect(isItemPhoto("javascript:alert(1)")).toBe(false);
  });
});
