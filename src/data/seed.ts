import { addDays } from "date-fns";

import { toDateKey, toSlotKey } from "@/lib/booking";
import type { Booking, Category, Item, User } from "@/lib/booking";
import type { AppState } from "@/lib/store";

const seedUsers: User[] = [
  { id: "u1", name: "John Doe", role: "admin" },
  { id: "u2", name: "Mary Doe", role: "employee" },
  { id: "u3", name: "Steven Doe", role: "employee" },
  { id: "u4", name: "Alex Doe", role: "employee" },
  { id: "u5", name: "Priya Doe", role: "employee" },
];

const seedCategories: Category[] = [
  { id: "vehicles", name: "Vehicles", icon: "car", color: "blue" },
  { id: "projectors", name: "Projectors", icon: "projector", color: "violet" },
  { id: "starlink", name: "StarLink units", icon: "satellite", color: "orange" },
];

// Photos are files in `public/items/`, so they cost no localStorage space.
const seedItems: Item[] = [
  {
    id: "v-01",
    code: "V-01",
    name: "Ford F-150",
    categoryId: "vehicles",
    description: "Crew-cab pickup with an open load bed. Fuel card in the glovebox.",
    location: "Bay 3",
    status: "active",
    photo: "/items/ford-f150.jpg",
  },
  {
    id: "v-02",
    code: "V-02",
    name: "Toyota Hilux",
    categoryId: "vehicles",
    description: "Double-cab pickup with a canopy, suited to site visits off the road.",
    location: "Bay 4",
    status: "active",
    photo: "/items/toyota-hilux.jpg",
  },
  {
    id: "v-03",
    code: "V-03",
    name: "Nissan Leaf",
    categoryId: "vehicles",
    description: "Electric hatchback for town trips. Charge cable is in the boot.",
    location: "Visitor car park, space 12",
    status: "active",
    photo: "/items/nissan-leaf.jpg",
  },
  {
    id: "p-01",
    code: "P-01",
    name: "Epson EB-W49 Projector",
    categoryId: "projectors",
    description: "1080p projector with HDMI and USB-C cables, in a padded carry case.",
    location: "Equipment room, shelf A",
    status: "active",
    photo: "/items/epson-projector.jpg",
  },
  {
    id: "p-02",
    code: "P-02",
    name: "BenQ MW550 Projector",
    categoryId: "projectors",
    description: "Portable projector. The lamp has failed and is waiting on a replacement.",
    location: "Equipment room, shelf A",
    status: "out_of_service",
    photo: "/items/benq-projector.jpg",
  },
  {
    id: "s-01",
    code: "S-01",
    name: "StarLink Mini 1",
    categoryId: "starlink",
    description: "Satellite internet kit for off-site work, with a 12V power adapter.",
    location: "Equipment room, shelf C",
    status: "active",
    photo: "/items/starlink-mini.jpg",
  },
  {
    id: "s-02",
    code: "S-02",
    name: "StarLink Mini 2",
    categoryId: "starlink",
    description: "Satellite internet kit for off-site work, with a 12V power adapter.",
    location: "Equipment room, shelf C",
    status: "active",
    photo: "/items/starlink-mini.jpg",
  },
  {
    id: "s-03",
    code: "S-03",
    name: "StarLink Standard 1",
    categoryId: "starlink",
    description: "Full-size dish and tripod, for longer stays at remote sites.",
    location: "Equipment room, shelf D",
    status: "active",
    photo: "/items/starlink-standard.jpg",
  },
  {
    id: "s-04",
    code: "S-04",
    name: "StarLink Standard 2",
    categoryId: "starlink",
    description: "Full-size dish and tripod, for longer stays at remote sites.",
    location: "Equipment room, shelf D",
    status: "active",
    photo: "/items/starlink-standard.jpg",
  },
];

/**
 * Example bookings, dated relative to `today` so the demo never opens onto
 * an empty timeline. One booking runs from yesterday to tomorrow, so something
 * is always out, and a few ended last week so the Past tabs have something
 * to show. Nothing is booked on P-02, which is out of service, and
 * nothing by John, the admin, who can't hold bookings.
 */
function createSeedBookings(today: Date): Booking[] {
  const slot = (offset: number, hour: number) =>
    toSlotKey(toDateKey(addDays(today, offset)), hour);
  const booking = (
    n: number,
    itemId: string,
    userId: string,
    start: [number, number],
    end: [number, number],
  ): Booking => ({
    id: `seed-${n}`,
    itemId,
    userId,
    start: slot(...start),
    end: slot(...end),
  });

  return [
    // Out now: started yesterday, due back tomorrow.
    booking(1, "v-01", "u2", [-1, 9], [1, 17]),
    booking(2, "v-01", "u3", [3, 8], [5, 17]),

    // Back-to-back on the Hilux: one returns at 12:00, the next picks up at 12:00.
    booking(3, "v-02", "u3", [1, 9], [2, 12]),
    booking(4, "v-02", "u4", [2, 12], [4, 10]),

    booking(5, "v-03", "u5", [5, 8], [8, 17]),
    booking(6, "p-01", "u5", [1, 8], [2, 17]),
    booking(7, "s-01", "u2", [2, 7], [9, 17]),
    booking(8, "s-02", "u3", [3, 9], [6, 16]),
    booking(9, "s-03", "u4", [6, 8], [10, 12]),
    booking(10, "s-04", "u5", [7, 10], [9, 15]),

    // Returned last week.
    booking(11, "p-01", "u2", [-6, 9], [-4, 17]),
    booking(12, "v-03", "u3", [-5, 8], [-3, 17]),
    booking(13, "s-02", "u4", [-9, 9], [-7, 12]),
  ];
}

export function createSeedState(today: Date): AppState {
  return {
    users: seedUsers,
    categories: seedCategories,
    items: seedItems,
    bookings: createSeedBookings(today),
  };
}
