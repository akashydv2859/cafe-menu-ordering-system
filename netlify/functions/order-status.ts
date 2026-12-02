import type { Config } from "@netlify/functions";
import { inArray } from "drizzle-orm";
import { db } from "../../db/index.js";
import { orders } from "../../db/schema.js";

// Lets a customer's phone check whether their orders are being prepared or ready.
// Returns only the status for the order numbers it was given (no names or items).
export default async (req: Request) => {
  const ids = (new URL(req.url).searchParams.get("ids") || "")
    .split(",").map(Number).filter((n) => Number.isInteger(n) && n > 0).slice(0, 10);
  if (!ids.length) return Response.json({ orders: [] });
  const rows = await db.select({ id: orders.id, status: orders.status }).from(orders).where(inArray(orders.id, ids));
  return Response.json({ orders: rows }, { headers: { "cache-control": "no-store" } });
};

export const config: Config = { path: "/api/order-status", method: "GET" };
