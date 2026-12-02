import { asc, eq } from "drizzle-orm";
import { db } from "./index.js";
import { appMeta, menuItems } from "./schema.js";

// The starting menu (same as the built-in menu in index.html). Loaded into the database once.
const MENU: [string, string[]][] = [
  ["Hot Beverages", ["Small Coffee", "Big Coffee", "Jaggery Coffee", "Black Coffee", "Honey Coffee"]],
  ["Milk", ["Horlicks", "Boost", "Badam Milk", "Cold Badam Milk"]],
  ["Tea", ["Masala Tea", "Black Tea", "Lemon Tea"]],
  ["Cold Beverages", ["Filter Cold Coffee", "Black Cold Coffee"]],
  ["Special Beverages", ["Hot Chocolate", "Italian Filter Cold Coffee", "Café Bambon", "French Press", "Civet Coffee"]],
  ["Café Specials", ["Bun Maska", "Chur Muri", "Avalaki", "Nippat Masala"]],
  ["Fresh Juices", ["Lime Soda", "Lime Salt Sweet", "Watermelon Juice", "Mosambi Juice", "Orange Juice", "Apple Juice", "Pineapple Juice"]],
  ["Milk Shakes", ["Muskmelon Milk Shake", "Butter Fruit Milk Shake", "Apple Milk Shake", "Pomegranate Milk Shake", "Dry Fruit Shake", "Chocolate Milk Shake"]],
  ["Snacks", ["Veg Cheese Sandwich", "Veg Sandwich", "Corn Sandwich", "Veg Cheese Burger", "Salted French Fries", "Masala French Fries", "Peri Peri French Fries", "Cheese French Fries", "Maggi", "Cheese Maggi", "Sweet Corn", "Chat Pat Corn", "Cheese Ball", "Veg Finger", "Pizza"]],
];
const SPECIALS = ["Cheese Ball", "Veg Finger", "Pizza", "Chocolate Milk Shake", "Cold Badam Milk", "Civet Coffee"];

let seeded = false;
export async function ensureSeeded() {
  if (seeded) return;
  const found = await db.select({ key: appMeta.key }).from(appMeta).where(eq(appMeta.key, "seeded")).limit(1);
  if (found.length) { seeded = true; return; }
  const inserted = await db.insert(appMeta).values({ key: "seeded", value: new Date().toISOString() }).onConflictDoNothing().returning();
  if (!inserted.length) { seeded = true; return; }
  let sort = 0;
  const rows = MENU.flatMap(([category, names]) =>
    names.map((name) => {
      const sp = SPECIALS.indexOf(name);
      return {
        name,
        category,
        sort: sort++,
        special: sp >= 0,
        featuredOrder: name === "Small Coffee" ? 0 : sp >= 0 ? sp + 1 : null,
        featuredLabel: name === "Small Coffee" ? "Coffee" : null,
      };
    })
  );
  await db.insert(menuItems).values(rows).onConflictDoNothing();
  seeded = true;
}

export async function allItems() {
  await ensureSeeded();
  return db.select().from(menuItems).orderBy(asc(menuItems.sort), asc(menuItems.id));
}
