import type { Config } from "@netlify/functions";
import { db } from "../../db/index.js";
import { orders, type OrderLine } from "../../db/schema.js";
import { allItems } from "../../db/seed.js";

export const TABLES = 6;

// A customer sends their chosen items with their table number and name. No prices or payment.
export default async (req: Request) => {
  let body: any;
  try { body = await req.json(); } catch { return Response.json({ error: "Invalid request" }, { status: 400 }); }
  const table = Number(body?.table);
  const name = String(body?.name ?? "").replace(/\s+/g, " ").trim().slice(0, 40);
  const note = String(body?.note ?? "").replace(/\s+/g, " ").trim().slice(0, 200) || null;
  if (!Array.isArray(body?.items) || !body.items.length) return Response.json({ error: "Please add at least one item" }, { status: 400 });
  if (!Number.isInteger(table) || table < 1 || table > TABLES) return Response.json({ error: `Choose a table from 1 to ${TABLES}` }, { status: 400 });
  if (!name) return Response.json({ error: "Please enter your name" }, { status: 400 });

  // Only accept items that are currently on the menu.
  const available = new Set((await allItems()).filter((i) => !i.hidden).map((i) => i.name));
  const merged = new Map<string, number>();
  for (const l of body.items.slice(0, 50)) {
    const n = String(l?.name ?? "");
    const q = Math.round(Number(l?.qty));
    if (!n || !Number.isFinite(q) || q < 1) continue;
    merged.set(n, Math.min(20, (merged.get(n) ?? 0) + q));
  }
  const missing = [...merged.keys()].filter((n) => !available.has(n));
  if (missing.length) return Response.json({ error: `Sorry, not available right now: ${missing.join(", ")}`, missing }, { status: 409 });
  const items: OrderLine[] = [...merged].map(([name, qty]) => ({ name, qty }));
  if (!items.length) return Response.json({ error: "Please add at least one item" }, { status: 400 });

  const [row] = await db.insert(orders).values({ tableNumber: table, name, items, note }).returning({ id: orders.id });
  return Response.json({ ok: true, id: row.id }, { status: 201 });
};

export const config: Config = { path: "/api/order", method: "POST" };
