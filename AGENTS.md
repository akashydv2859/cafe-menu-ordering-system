# AGENTS.md

## Architecture
- `index.html` is the public menu. The menu data lives in the `M` array: `[sectionTitle, [[itemName, optionalPhotoPath], ...]]`. Sections and nav are rendered from it at runtime.
- `photos/<slug>.jpg` holds the default photo for each item. The slug is the lowercased name with each run of non-alphanumerics turned into `-`, e.g. "Café Bambon" becomes `caf-bambon.jpg`.
- Images load through Netlify Image CDN (the `cdn()` helper) with a `srcset` at 320/480/720 widths.
- The `P` map and `tint()` set the gradient colours shown behind each photo while it loads.
- `FEATURED` lists item names (must match `M` exactly) shown in the "Featured picks" rail, taken from the café's chalkboard. An entry can be `[itemName, label]` to show a different title (the first card shows "Small Coffee" as "Coffee"). Plain-string entries also get a gold "Special" tag in the full menu. `NON_VEG` lists any items that should not get the green veg mark (empty: the whole menu is vegetarian).
- `photos/cafe-interior.jpg` (welcome background, About section) and `photos/hero-coffee-table.jpg` (intro showcase) are site photos, not menu items.
- Customers build an order on the menu (Add / +/- on each item, saved in localStorage), then choose their table (1–6) and name in the order sheet and send it (`POST /api/order`, `netlify/functions/order.ts`; items are checked against the live menu). After sending, the phone stores the order ids in localStorage (`mine`) and polls `GET /api/order-status?ids=` (status only, no names) to show Received → Preparing → Prepared in a bar at the bottom. There are no prices or payment.

- Live menu data is in Netlify Database (`db/schema.ts`: `menu_items`, `orders`, `app_meta`; `guests` is a legacy table no longer used). `index.html` loads it from `/api/menu` and falls back to its built-in `M`/`FEATURED` lists if the API is unavailable. `db/seed.ts` loads the starting menu once (guarded by the `seeded` row in `app_meta`), so keep it in sync with `M` for new installs.
- `admin.html` (served at `/admin`) is the admin dashboard: manage menu items (add/edit/hide/delete/reorder, photo upload, veg, Special tag, Featured picks) and an Orders tab showing each order's items, table number and name, with status New → Preparing → Prepared (`ready`) → Served / Cancelled, a delete button on every order (polls every 15 s, chimes on new orders), a Tables tab (each table's orders from the last 7 days, with "Clear this table's orders"), plus a Customers tab that groups those orders by customer name + table. On screens up to 760px wide the dashboard switches to a phone layout: bottom tab bar, sideways-scrolling filter rows, customer cards instead of a table and a full-screen item editor; keep both layouts working when changing it. `netlify.toml` rewrites `/admin` to `admin.html`. API: `netlify/functions/admin.ts` at `/api/admin/*`.
- Admin login uses the `ADMIN_EMAIL` / `ADMIN_PASSWORD` environment variables; sessions are a signed HttpOnly cookie (`netlify/lib/auth.ts`). Never hard-code credentials.
- `?table=N` in the menu URL preselects the table in the order sheet, e.g. for per-table QR codes. The footer has a small "Staff login" link to `/admin`.
- Uploaded photos are stored in Netlify Blobs (`menu-photos` store) and served from `/api/photo/<key>.jpg`.
- Schema changes need a migration: edit `db/schema.ts`, then `npx drizzle-kit generate --name <change>`.

## Conventions
- No framework or build step for the pages: plain HTML/CSS/JS. Server code lives in Netlify Functions.
- New item: add it in the admin dashboard. For a built-in photo, add `photos/<slug>.jpg` (4:3, ~900×675).
- No emojis in the menu UI. Use real-looking photos only.
