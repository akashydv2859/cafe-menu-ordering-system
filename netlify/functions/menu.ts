import type { Config } from "@netlify/functions";
import { allItems } from "../../db/seed.js";

// Public menu: every visible item, in display order.
export default async () => {
  const items = (await allItems())
    .filter((i) => !i.hidden)
    .map(({ name, category, photo, veg, special, featuredOrder, featuredLabel }) => ({ name, category, photo, veg, special, featuredOrder, featuredLabel }));
  return Response.json({ items }, { headers: { "cache-control": "public, max-age=0, must-revalidate" } });
};

export const config: Config = { path: "/api/menu", method: "GET" };
