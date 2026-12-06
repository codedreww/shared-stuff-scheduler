import { describe, expect, it } from "vitest";

import { barFor, slotAt } from "@/lib/timeline";

const RANGE = "2026-12-07";

describe("barFor", () => {
  it("places a one-day booking at the start of a week", () => {
    const bar = barFor({ start: "2026-12-07T00:00", end: "2026-12-08T00:00" }, RANGE, 7);
    expect(bar?.leftPct).toBe(0);
    expect(bar?.widthPct).toBeCloseTo(14.2857, 3);
    expect(bar?.clippedStart).toBe(false);
    expect(bar?.clippedEnd).toBe(false);
  });

  it("places a booking by its real hours", () => {
    const bar = barFor({ start: "2026-12-08T12:00", end: "2026-12-08T18:00" }, RANGE, 7);
    expect(bar?.leftPct).toBeCloseTo((36 / 168) * 100, 6);
    expect(bar?.widthPct).toBeCloseTo((6 / 168) * 100, 6);
  });

  it("clips a booking that starts before the range", () => {
    const bar = barFor({ start: "2026-12-06T10:00", end: "2026-12-08T00:00" }, RANGE, 7);
    expect(bar?.leftPct).toBe(0);
    expect(bar?.clippedStart).toBe(true);
    expect(bar?.widthPct).toBeCloseTo(14.2857, 3);
  });

  it("clips a booking that ends after the range", () => {
    const bar = barFor({ start: "2026-12-13T10:00", end: "2026-12-20T10:00" }, RANGE, 7);
    expect(bar?.clippedEnd).toBe(true);
    expect(bar?.clippedStart).toBe(false);
    expect((bar?.leftPct ?? 0) + (bar?.widthPct ?? 0)).toBe(100);
  });

  it("returns null for a booking wholly outside the range", () => {
    expect(barFor({ start: "2026-12-01T09:00", end: "2026-12-03T09:00" }, RANGE, 7)).toBeNull();
    expect(barFor({ start: "2026-12-14T09:00", end: "2026-12-15T09:00" }, RANGE, 7)).toBeNull();
    expect(barFor({ start: "2026-12-05T09:00", end: "2026-12-07T00:00" }, RANGE, 7)).toBeNull();
  });
});

describe("slotAt", () => {
  it("maps a position to the hour under it", () => {
    // 1.5 days into a 7-day range is day 2 at 12:00.
    expect(slotAt((36 / 168) * 100, RANGE, 7)).toBe("2026-12-08T12:00");
  });

  it("snaps early hours up to 7:00", () => {
    expect(slotAt((2 / 168) * 100, RANGE, 7)).toBe("2026-12-07T07:00");
  });

  it("snaps late hours down to 19:00", () => {
    expect(slotAt((22 / 168) * 100, RANGE, 7)).toBe("2026-12-07T19:00");
  });

  it("stays inside the range at the edges", () => {
    expect(slotAt(0, RANGE, 7)).toBe("2026-12-07T07:00");
    expect(slotAt(100, RANGE, 7)).toBe("2026-12-13T19:00");
  });
});
