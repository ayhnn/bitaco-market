# Bitaco Market

A mobile-first grocery and household shopping website for Bitaco Market in Duhok, Iraq. Prices are displayed in Iraqi dinars (IQD) with English, Kurdish, and Arabic localization (including RTL layout support). Customers browse the catalog, save favorites, build a persistent cart, and send cash-on-delivery orders through WhatsApp.

## Core features

- **Multilingual storefront (`en`, `ku`, `ar`)**: Full UI, category, product, unit, and WhatsApp order message translation with automatic RTL support.
- **Catalog & search**: 20 seeded grocery products across 5 categories, discount pricing badges, stock limits, and typo-tolerant Latin/Kurdish/Arabic search.
- **Shopping cart & checkout**: Persistent browser cart, live server-side price/stock/availability verification before checkout, 4-digit order reference, WhatsApp click-to-chat, and clipboard copy fallback.
- **Cloudflare backend**: Cloudflare Workers (`src/server.ts`), Cloudflare D1 (`DB`), and Cloudflare R2 (`BUCKET`), with automatic local Node.js SQLite and filesystem storage in development.
- **Protected admin panel (`/admin`)**: Signed HMAC-SHA256 admin sessions, mobile-first product/category CRUD, 1-tap Featured/Availability toggles, dedicated **Discounts** manager (per-product & bulk category sales), editable homepage Hero Carousel & Promo Cards, bulk ZIP catalog import, 800 × 800 WebP photo processing, social promo poster export, and store/delivery settings.

Opening WhatsApp prepares the message; the customer presses **Send** inside WhatsApp to place the order.

## Stack

- React 19, TypeScript, TanStack Start, TanStack Router, and TanStack Query
- Vite and Tailwind CSS v4
- Cloudflare Workers, D1, and R2 (with Node.js `node:sqlite` + `.data/r2` local fallback)

## Local development

Requires Node.js 22+ (or Bun) and dependencies installed:

```sh
npm install
npm run dev
```

Run checks:

```sh
npm test
npm run lint
npm run build
```

## Cloudflare setup & GitHub deployment

Before deploying to Cloudflare Workers (or connecting your GitHub repository to Cloudflare Workers Builds), complete the following one-time setup:

1. **D1 database configured in `wrangler.jsonc`**:
   - Database name: `bitaco-market-db`
   - Database ID: `901a6d3f-45ac-4e9b-8328-e9a28a3b1db1`
   - Migrations directory: `d1/migrations` (`0001_bitaco_d1.sql`, `0002_hero_banners.sql`, `0003_promo_offers.sql`)

2. **Apply all D1 migrations** (creates catalog, hero banner, and promo offer tables and seeds initial data):

   ```sh
   npx wrangler d1 migrations apply bitaco-market-db --remote
   ```

3. **Create the R2 bucket**:

   ```sh
   npx wrangler r2 bucket create bitaco-market-images
   ```

4. **Configure Worker secrets and variables** (in Cloudflare Dashboard → Workers & Pages → Settings → Variables & Secrets, or via `npx wrangler secret put`):
   - `ADMIN_PASSWORD`: Administrator sign-in password (if omitted, `/admin` renders a one-time first-run setup form that stores a PBKDF2-hashed password in D1).
   - `ADMIN_SESSION_SECRET`: Random secret (at least 16 characters) for signing admin session tokens.
   - `ADMIN_EMAILS`: Optional comma-separated allowlist of authorized admin emails.
   - `PREVIEW_READ_ONLY` / `VITE_PREVIEW_READ_ONLY`: Optional `"true"` flag for read-only preview deployments.

   Never prefix `ADMIN_PASSWORD` or `ADMIN_SESSION_SECRET` with `VITE_` or commit real `.env` files.

5. **Deploy manually or via GitHub**:
   - Manual deploy:
     ```sh
     npm run build
     npx wrangler deploy
     ```
   - GitHub → Cloudflare Workers Builds: Connect this repository in the Cloudflare Dashboard with build command `npm run build` (or `bun run build`) and deploy command `npx wrangler deploy` (or `bunx wrangler deploy`).

## Order contact

The fallback store WhatsApp number in `src/data/products.ts` is overridden by the `store_settings` record saved from `/admin` in D1.
