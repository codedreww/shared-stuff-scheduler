import { describe, expect, it } from "vitest";

import {
  firstName,
  formatDay,
  formatHour,
  formatNights,
  formatRange,
  formatShortRange,
  formatShortSlot,
  formatSlot,
  formatSpan,
  formatWeekRange,
  initials,
} from "@/lib/format";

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

describe("formatShortSlot", () => {
  it("shows weekday and hour", () => {
    expect(formatShortSlot("2026-12-08T14:00")).toBe("Tue 14:00");
  });
});

describe("formatDay and formatHour", () => {
  it("writes a date key and an hour", () => {
    expect(formatDay("2026-12-08")).toBe("Tue 8 Dec 2026");
    expect(formatHour(7)).toBe("07:00");
    expect(formatHour(19)).toBe("19:00");
  });
});

describe("formatNights", () => {
  it("says same day, singular and plural", () => {
    expect(formatNights(0)).toBe("Same day");
    expect(formatNights(1)).toBe("1 night");
    expect(formatNights(3)).toBe("3 nights");
  });
});

describe("formatWeekRange", () => {
  it("shares the month and year when it can", () => {
    expect(formatWeekRange("2026-12-07")).toBe("7 – 13 Dec 2026");
  });
  it("starts on any day, not just a Monday", () => {
    expect(formatWeekRange("2026-12-06")).toBe("6 – 12 Dec 2026");
    expect(formatWeekRange("2026-12-29")).toBe("29 Dec 2026 – 4 Jan 2027");
  });
  it("names both months across a month boundary", () => {
    expect(formatWeekRange("2026-11-30")).toBe("30 Nov – 6 Dec 2026");
  });
  it("names both years across a year boundary", () => {
    expect(formatWeekRange("2026-12-28")).toBe("28 Dec 2026 – 3 Jan 2027");
  });
});

describe("formatSpan", () => {
  it("leaves out the date of a return on the same day", () => {
    expect(formatSpan("2026-12-06T15:00", "2026-12-06T17:00")).toBe("Sun 6 Dec 15:00 to 17:00");
  });

  it("writes both dates when the return is on another day", () => {
    expect(formatSpan("2026-12-06T15:00", "2026-12-07T09:00")).toBe("Sun 6 Dec 15:00 to Mon 7 Dec 09:00");
  });
});

describe("formatShortRange", () => {
  it("uses weekdays for a short loan", () => {
    expect(formatShortRange("2026-12-08T14:00", "2026-12-10T10:00")).toBe("Tue 14:00 – Thu 10:00");
  });

  it("adds the day of the month once the weekday could repeat", () => {
    expect(formatShortRange("2026-12-09T07:00", "2026-12-16T17:00")).toBe("Wed 9 07:00 – Wed 16 17:00");
    expect(formatShortRange("2026-12-09T17:00", "2026-12-16T07:00")).toBe("Wed 9 17:00 – Wed 16 07:00");
  });
});
