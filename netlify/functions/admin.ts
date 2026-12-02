import type { Config } from "@netlify/functions";
import { getStore } from "@netlify/blobs";
import { randomUUID } from "node:crypto";
import { and, desc, eq, gte, max } from "drizzle-orm";
import { db } from "../../db/index.js";
import { menuItems, orders } from "../../db/schema.js";
import { allItems } from "../../db/seed.js";
import { checkCredentials, clearCookie, credentialsConfigured, isAdmin, sessionCookie } from "../lib/auth.js";

const json = (data: unknown, status = 200, headers: Record<string, string> = {}) =>
  Response.json(data, { status, headers: { "cache-control": "no-store", ...headers } });
const bad = (error: string, status = 400) => json({ error }, status);
const clean = (v: unknown, n = 60) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, n);

function itemFields(b: any) {
  const out: Partial<typeof menuItems.$inferInsert> = {};
  if ("name" in b) out.name = clean(b.name);
  if ("category" in b) out.category = clean(b.category, 40);
  if ("photo" in b) out.photo = b.photo && /^\/(photos|api\/photo)\/[\w.-]+\.jpg$/.test(b.photo) ? b.photo : null;
  if ("veg" in b) out.veg = !!b.veg;
  if ("hidden" in b) out.hidden = !!b.hidden;
  if ("special" in b) out.special = !!b.special;
  if ("featuredOrder" in b) out.featuredOrder = b.featuredOrder === null || b.featuredOrder === "" ? null : Math.max(0, Math.min(999, Math.round(Number(b.featuredOrder)) || 0));
  if ("featuredLabel" in b) out.featuredLabel = clean(b.featuredLabel) || null;
  return out;
}

async function write(fn: () => Promise<unknown>) {
  try { await fn(); return json({ ok: true }); }
  catch (e: any) {
    if (String(e?.code) === "23505" || /unique/i.test(String(e?.message))) return bad("An item with this name already exists", 409);
    throw e;
  }
}

export default async (req: Request) => {
  const path = new URL(req.url).pathname.replace(/^\/api\/admin\/?/, "").replace(/\/$/, "");
  const m = req.method;

  if (path === "login" && m === "POST") {
    if (!credentialsConfigured()) return bad("Admin login is not set up yet", 503);
    let b: any = {};
    try { b = await req.json(); } catch {}
    if (!checkCredentials(b.email ?? "", b.password ?? "")) {
      await new Promise((r) => setTimeout(r, 800)); // slow down guessing
      return bad("Wrong email or password", 401);
    }
    return json({ ok: true }, 200, { "set-cookie": sessionCookie() });
  }
  if (path === "logout" && m === "POST") return json({ ok: true }, 200, { "set-cookie": clearCookie() });

  if (!isAdmin(req)) return bad("Please log in", 401);
  if (m !== "GET" && !(req.headers.get("content-type") || "").match(/application\/json|image\/jpeg/)) return bad("Unsupported request", 415);

  if (path === "me" && m === "GET") return json({ ok: true });

  // Menu items
  if (path === "items" && m === "GET") return json({ items: await allItems() });
  if (path === "items" && m === "POST") {
    const f = itemFields(await req.json());
    if (!f.name || !f.category) return bad("Name and category are required");
    await allItems();
    const [{ top }] = await db.select({ top: max(menuItems.sort) }).from(menuItems);
    return write(() => db.insert(menuItems).values({ ...f, name: f.name!, category: f.category!, sort: (top ?? 0) + 1 }));
  }
  let mm = path.match(/^items\/(\d+)$/);
  if (mm && m === "PUT") {
    const f = itemFields(await req.json());
    if (("name" in f && !f.name) || ("category" in f && !f.category)) return bad("Name and category are required");
    return write(() => db.update(menuItems).set(f).where(eq(menuItems.id, +mm![1])));
  }
  if (mm && m === "DELETE") {
    await db.delete(menuItems).where(eq(menuItems.id, +mm[1]));
    return json({ ok: true });
  }
  mm = path.match(/^items\/(\d+)\/move$/);
  if (mm && m === "POST") {
    const dir = (await req.json()).dir === -1 ? -1 : 1;
    const list = await allItems();
    const i = list.findIndex((x) => x.id === +mm![1]);
    if (i < 0) return bad("Item not found", 404);
    const same = list.filter((x) => x.category === list[i].category);
    const j = same.findIndex((x) => x.id === list[i].id) + dir;
    if (j < 0 || j >= same.length) return json({ ok: true });
    const a = list[i], b = same[j];
    await db.update(menuItems).set({ sort: b.sort }).where(eq(menuItems.id, a.id));
    await db.update(menuItems).set({ sort: a.sort }).where(eq(menuItems.id, b.id));
    if (a.sort === b.sort) await db.update(menuItems).set({ sort: a.sort + dir }).where(eq(menuItems.id, a.id));
    return json({ ok: true });
  }

  // Photo upload (JPEG prepared in the browser)
  if (path === "upload" && m === "POST") {
    const buf = await req.arrayBuffer();
    const b = new Uint8Array(buf);
    if (b.length < 100 || b.length > 3_000_000 || b[0] !== 0xff || b[1] !== 0xd8) return bad("Please upload a JPEG photo under 3 MB");
    const key = `${randomUUID()}.jpg`;
    await getStore("menu-photos").set(key, buf);
    return json({ photo: `/api/photo/${key}` }, 201);
  }

  // Orders (items + table number + name)
  if (path === "orders" && m === "GET") {
    const days = Math.min(30, Math.max(1, Number(new URL(req.url).searchParams.get("days")) || 1));
    const since = new Date(Date.now() - days * 864e5);
    const rows = await db.select().from(orders).where(gte(orders.createdAt, since)).orderBy(desc(orders.createdAt)).limit(500);
    return json({ orders: rows });
  }
  // Clear all orders for one table within the last N days
  if (path === "orders" && m === "DELETE") {
    const sp = new URL(req.url).searchParams;
    const table = Number(sp.get("table"));
    const days = Math.min(30, Math.max(1, Number(sp.get("days")) || 7));
    if (!Number.isInteger(table) || table < 1 || table > 6) return bad("Choose a table from 1 to 6");
    const gone = await db.delete(orders).where(and(eq(orders.tableNumber, table), gte(orders.createdAt, new Date(Date.now() - days * 864e5)))).returning({ id: orders.id });
    return json({ ok: true, deleted: gone.length });
  }
  mm = path.match(/^orders\/(\d+)$/);
  if (mm && m === "PUT") {
    const status = String((await req.json()).status);
    if (!["new", "preparing", "ready", "served", "cancelled"].includes(status)) return bad("Unknown status");
    await db.update(orders).set({ status }).where(eq(orders.id, +mm[1]));
    return json({ ok: true });
  }
  if (mm && m === "DELETE") {
    await db.delete(orders).where(eq(orders.id, +mm[1]));
    return json({ ok: true });
  }

  return bad("Not found", 404);
};

export const config: Config = { path: ["/api/admin", "/api/admin/*"] };
