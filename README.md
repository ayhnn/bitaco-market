# Bitaco Market

A mobile-first grocery and household shopping website for Bitaco Market in Duhok, Iraq. Prices are shown in Iraqi dinars (IQD). Customers prepare orders in the site and submit them through WhatsApp; payment is cash on delivery.

## Current features

- Responsive storefront with product search and category filtering.
- Product details and a persistent shopping cart.
- Cash-on-delivery checkout with a four-digit order reference.
- WhatsApp click-to-chat message containing customer details, items, subtotal, and delivery fee.
- Copy-order-details fallback when WhatsApp is unavailable.
- Supabase-backed catalog, store settings, and protected administrator functions.
- Protected administration page at `/admin` for products, categories, store settings, and image uploads.

Opening WhatsApp does not submit an order by itself. The customer must press **Send** in WhatsApp.

## Admin photo studio

The admin photo editor runs BiRefNet-lite locally in the browser through Transformers.js and
ONNX Runtime Web. The BiRefNet source and published model-card declarations identify the model as
MIT-licensed, and Transformers.js is Apache-2.0; ONNX Runtime Web is MIT. The ONNX export is a
third-party conversion of the upstream checkpoint, and model training-data terms have not been
independently adjudicated. The configured export currently tracks its `main` revision rather than a
verified immutable commit, so review its provenance and pin a commit before production use.
ONNX Runtime Web 1.31.1 is used through a same-origin allowlisted proxy. Model and runtime assets
benefit from browser and edge HTTP caching; the WASM runtime is fetched on demand rather than kept
in a second in-memory cache, reducing retained mobile memory. It is not shipped in the storefront
build. Source photos stay on-device until an administrator approves the edited image. WebGPU is
preferred when available, with single-threaded WASM fallback.
Admin users can manually erase/restore mask areas, undo/redo, and compare the source. The five-product
trial requires individual selection and approval; it does not automatically modify the catalog.
Physical iPhone Safari performance has not been verified.

## Stack

- React, TypeScript, TanStack Start, and Vite.
- Cloudflare Vite plugin and Wrangler for Cloudflare Workers.
- Supabase for authentication, catalog data, settings, and product-image storage.

## Local development

Requires Bun and a supported Node.js version.

```sh
bun install
bun run dev
```

Run checks:

```sh
bun run test
bun run build
bun run preview
```

Deploy only after Supabase credentials and the Cloudflare environment are configured and the site has been reviewed:

```sh
bun run deploy
```

## Environment variables

Copy `.env.example` to `.env` for local development and fill in the values.

- `VITE_SUPABASE_URL`: public Supabase project URL used by the browser build.
- `VITE_SUPABASE_PUBLISHABLE_KEY`: public Supabase publishable/anon key used by the browser build.
- `SUPABASE_URL`: server-side Supabase project URL.
- `SUPABASE_PUBLISHABLE_KEY`: server-side publishable key for authenticated requests.
- `SUPABASE_SERVICE_ROLE_KEY`: server-only service-role key for private image operations. Never prefix this with `VITE_`.
- `ADMIN_EMAILS`: comma-separated allowlist for initial administrator access.

Set browser `VITE_*` values as build variables and server values as Worker secrets/vars. Never commit real secrets or an actual `.env` file.

The database must be active and have the SQL migration in `drizzle/migrations/0000_create_bitaco_ordering_catalog.sql` applied before the live catalog, administrator login, and product storage can work.
Create the public Supabase Storage bucket named `product-images`; administrators can upload JPEG, PNG, WebP, or AVIF images up to 5 MB from `/admin`.

## Cloudflare Preview mode

Non-production branch previews use a read-only admin mode. Admin access still requires an authenticated Supabase user with the existing admin role. Product, category, and store-setting mutations are blocked server-side in Preview. Product/category photos uploaded while testing are stored under the `preview/` prefix in the `product-images` bucket and are not attached to saved catalog records.

## Order contact

The WhatsApp fallback number is defined in `src/data/products.ts`. The value saved in the Supabase `store_settings` record takes precedence when configured.
