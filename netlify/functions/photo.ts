import type { Config, Context } from "@netlify/functions";
import { getStore } from "@netlify/blobs";

// Serves photos uploaded from the admin dashboard.
export default async (_req: Request, context: Context) => {
  const key = context.params.key;
  if (!/^[a-z0-9-]+\.jpg$/.test(key)) return new Response("Not found", { status: 404 });
  const data = await getStore("menu-photos").get(key, { type: "arrayBuffer" });
  if (!data) return new Response("Not found", { status: 404 });
  return new Response(data, { headers: { "content-type": "image/jpeg", "cache-control": "public, max-age=31536000, immutable" } });
};

export const config: Config = { path: "/api/photo/:key", method: "GET" };
