# Bitaco Market

A mobile-first grocery and household shopping website for Bitaco Market in Duhok, Iraq. Prices are shown in Iraqi dinars (IQD). Customers prepare orders in the site and submit them through WhatsApp; payment is cash on delivery.

## Current features

- Responsive storefront with product search and category filtering.
- Product details and a persistent shopping cart.
- Cash-on-delivery checkout with a four-digit order reference.
- WhatsApp click-to-chat message containing customer details, items, subtotal, and delivery fee.
- Copy-order-details fallback when WhatsApp is unavailable.
- Shared catalog and store settings backed by Supabase.

Opening WhatsApp does not submit an order by itself. The customer must press **Send** in WhatsApp.

## Stack

- React, TypeScript, TanStack Start, and Vite.
- Supabase for authentication, catalog data, settings, and product-image storage.
- Cloudflare-compatible Nitro output for hosting.

## Local development

Requires Bun and Node.js.

```sh
bun install
bun run dev
```

Automated verification runs the test suite and production build on pushes to the work branches and on pull requests.

Run verification locally:

```sh
bun run test
bun run build
```

## Environment variables

Copy `.env.example` to `.env` and fill in the values locally.

- `SUPABASE_URL`: Supabase project URL.
- `SUPABASE_PUBLISHABLE_KEY`: Supabase publishable/anon key.
- `SUPABASE_SERVICE_ROLE_KEY`: server-only service role key for private image operations. Never prefix this with `VITE_`.
- `ADMIN_EMAILS`: comma-separated allowlist for initial administrator access.
- `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`: optional build-time equivalents for the browser client.

Set the matching variables in Cloudflare Pages for both Preview and Production environments. Keep service-role credentials server-side and never commit `.env`.

The current Supabase project must be active and have the schema in `drizzle/migrations` applied before the shared catalog and administrator functions can work.

## Order contact

The WhatsApp fallback number is defined in `src/data/products.ts` and can later be replaced by the number stored in the Supabase `store_settings` record.
