import { describe, expect, it } from "vitest";

import { firstName, formatRange, formatSlot, initials } from "@/lib/format";

describe("formatSlot", () => {
  it("shows weekday, day, month and hour", () => {
    expect(formatSlot("2026-12-08T14:00")).toBe("Tue 8 Dec 14:00");
    expect(formatSlot("2026-12-10T07:00")).toBe("Thu 10 Dec 07:00");
  });
});

describe("formatRange", () => {
  it("joins the two ends with 'to'", () => {
    expect(formatRange("2026-12-08T14:00", "2026-12-10T10:00")).toBe(
      "Tue 8 Dec 14:00 to Thu 10 Dec 10:00",
    );
  });
});

describe("initials", () => {
  it("takes the first and last name", () => {
    expect(initials("Mary Doe")).toBe("MD");
    expect(initials("Ana María de la Cruz")).toBe("AC");
  });

  it("copes with one name or none", () => {
    expect(initials("cher")).toBe("C");
    expect(initials("  ")).toBe("?");
  });
});

describe("firstName", () => {
  it("returns the first word", () => {
    expect(firstName("Mary Doe")).toBe("Mary");
  });
});
