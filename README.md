# Kumbaradi Coffee – Digital Menu

A single-page, mobile-first digital menu for Kumbaradi Coffee (Sakleshpura). Guests scan the table QR code, browse the menu on their phones, add items to their order, choose their table number and enter their name, and send it to the café. It includes a welcome screen, featured picks, search, sticky category bar, vegetarian marks, an About section, light and dark themes, and a photo viewer for every item. There are no prices or payment.

The café manages the menu from the admin dashboard at `/admin`, and receives orders (items, table number and name) there. Admin login uses the `ADMIN_EMAIL` and `ADMIN_PASSWORD` environment variables set in Netlify.

## Tech
- Plain HTML/CSS/JS pages (`index.html` menu, `admin.html` dashboard)
- Netlify Functions API with Netlify Database (Postgres, Drizzle ORM) and Netlify Blobs for uploaded photos
- Item photos in `photos/` (900×675 JPEG), served resized as WebP through Netlify Image CDN
- QR code generated client-side (qrcode-generator via CDN)
- Hosted on Netlify

## Run locally
```
netlify dev --port 8889
```
Then open http://localhost:8889. Use `netlify dev` rather than opening the file directly, because images load through `/.netlify/images`.

## Roadmap
- Swap AI-generated photos for real café photos where wanted
- Add contact number, opening hours and social links to the footer once available
