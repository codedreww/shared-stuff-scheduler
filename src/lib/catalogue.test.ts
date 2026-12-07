import { describe, expect, it } from "vitest";

import type { Category, Item } from "@/lib/booking";
import {
  fieldForItemError,
  groupItems,
  isCategoryNameError,
  outOfServiceImpact,
  suggestCode,
} from "@/lib/catalogue";

const item = (code: string, categoryId: string, extra: Partial<Item> = {}): Item => ({
  id: code.toLowerCase(),
  code,
  name: `Item ${code}`,
  categoryId,
  description: "",
  location: "",
  status: "active",
  ...extra,
});

describe("suggestCode", () => {
  const items = [item("V-01", "vehicles"), item("V-03", "vehicles"), item("P-01", "projectors")];

  it("follows the highest code with the category's letters", () => {
    expect(suggestCode("Vehicles", "vehicles", items)).toBe("V-04");
    expect(suggestCode("Projectors", "projectors", items)).toBe("P-02");
  });

  it("uses the first letter of the name for a category with no items", () => {
    expect(suggestCode("Laptops", "laptops", items)).toBe("L-01");
    expect(suggestCode("cameras", null, items)).toBe("C-01");
  });

  it("carries on from other items with the same letters", () => {
    // A new "Vans" category would share V with the vehicles.
    expect(suggestCode("Vans", null, items)).toBe("V-04");
  });

  it("keeps wider numbers wide and ignores odd codes", () => {
    const odd = [item("T-009", "tools"), item("TOOLBOX", "tools")];
    expect(suggestCode("Tools", "tools", odd)).toBe("T-010");
  });

  it("falls back to X when the name has no letters", () => {
    expect(suggestCode("123", null, [])).toBe("X-01");
  });
});

describe("groupItems", () => {
  const categories: Category[] = [
    { id: "vehicles", name: "Vehicles", icon: "car", color: "blue" },
    { id: "empty", name: "Empty", icon: "box", color: "green" },
  ];
  const items = [
    item("V-10", "vehicles", { name: "Van", location: "Bay 3" }),
    item("V-02", "vehicles", { name: "Hilux", location: "Bay 4" }),
  ];

  it("keeps catalogue order, sorts by code and keeps empty categories", () => {
    const groups = groupItems(categories, items, "");
    expect(groups.map((g) => g.category.id)).toEqual(["vehicles", "empty"]);
    expect(groups[0].items.map((i) => i.code)).toEqual(["V-02", "V-10"]);
  });

  it("searches name, code, location and category, dropping empty groups", () => {
    expect(groupItems(categories, items, "bay 3")[0].items.map((i) => i.code)).toEqual(["V-10"]);
    expect(groupItems(categories, items, "vehicles")[0].items).toHaveLength(2);
    expect(groupItems(categories, items, "nothing")).toEqual([]);
  });
});

describe("outOfServiceImpact", () => {
  it("says how many bookings are affected", () => {
    expect(outOfServiceImpact({ active: 0, upcoming: 0 })).toBe("Nobody has it booked.");
    expect(outOfServiceImpact({ active: 0, upcoming: 1 })).toBe(
      "1 upcoming booking stays in place and will be flagged.",
    );
    expect(outOfServiceImpact({ active: 0, upcoming: 3 })).toBe(
      "3 upcoming bookings stay in place and will be flagged.",
    );
  });

  it("names a booking that is out now separately from upcoming ones", () => {
    expect(outOfServiceImpact({ active: 1, upcoming: 0 })).toBe(
      "The booking that's out now stays in place and will be flagged.",
    );
    expect(outOfServiceImpact({ active: 1, upcoming: 2 })).toBe(
      "The booking that's out now and 2 upcoming bookings stay in place and will be flagged.",
    );
  });
});

describe("fieldForItemError and isCategoryNameError", () => {
  it("matches the store's messages to form fields", () => {
    expect(fieldForItemError("Enter a name.")).toBe("name");
    expect(fieldForItemError("Enter a code.")).toBe("code");
    expect(fieldForItemError("That code is already used by another item.")).toBe("code");
    expect(fieldForItemError("Choose a category.")).toBe("category");
    expect(fieldForItemError("That photo is too large to save in this browser. Try a smaller one.")).toBe("photo");
    expect(fieldForItemError("That photo can't be used. Choose another.")).toBe("photo");
    expect(fieldForItemError("Only an admin can manage items.")).toBeNull();
  });

  it("recognises category name problems only", () => {
    expect(isCategoryNameError("Enter a name.")).toBe(true);
    expect(isCategoryNameError('"Vehicles" is already a category.')).toBe(true);
    expect(isCategoryNameError("Only an admin can manage items.")).toBe(false);
  });
});
