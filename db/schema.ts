import { pgTable, serial, text, timestamp, integer, boolean, index, jsonb } from "drizzle-orm/pg-core";

// Every dish and drink on the menu. The public menu reads these; the admin dashboard edits them.
export const menuItems = pgTable("menu_items", {
  id: serial().primaryKey(),
  name: text().notNull().unique(),
  category: text().notNull(),
  photo: text(), // null = default /photos/<slug>.jpg
  veg: boolean().notNull().default(true),
  hidden: boolean().notNull().default(false),
  special: boolean().notNull().default(false), // gold "Special" tag in the full menu
  featuredOrder: integer("featured_order"), // null = not in Featured picks
  featuredLabel: text("featured_label"), // optional title shown on the featured card
  sort: integer().notNull().default(0),
  createdAt: timestamp("created_at").defaultNow(),
});

// Orders sent from the customer menu: chosen items, table number and name. No prices or payment.
export type OrderLine = { name: string; qty: number };
export const orders = pgTable(
  "orders",
  {
    id: serial().primaryKey(),
    tableNumber: integer("table_number").notNull(),
    name: text().notNull(),
    items: jsonb().$type<OrderLine[]>().notNull(),
    note: text(),
    status: text().notNull().default("new"), // new | preparing | served | cancelled
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("orders_created_idx").on(t.createdAt)]
);

// Legacy: guests' table check-ins from an earlier version (no longer written to).
export const guests = pgTable(
  "guests",
  {
    id: serial().primaryKey(),
    tableNumber: integer("table_number").notNull(),
    name: text().notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("guests_created_idx").on(t.createdAt)]
);

// Small key/value table, used to remember that the starting menu has been loaded once.
export const appMeta = pgTable("app_meta", {
  key: text().primaryKey(),
  value: text().notNull(),
});
