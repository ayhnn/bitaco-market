# Bitaco Market ordering upgrade

## Customer storefront
- Preserve the current green/white/black design, layouts, and bundled product photography while removing demo wording.
- Load categories, products, availability, featured status, and store settings from Lovable Cloud. Keep the existing images through a local-asset mapping and support uploaded image URLs for new products.
- Add bounded, scalable catalog queries with search/category filtering, loading/error/empty states, and mobile-friendly product cards.
- Keep only the customer's cart in browser storage so it survives refreshes; shared catalog and settings never use localStorage.

## WhatsApp cash-on-delivery checkout
- Validate full name, Iraqi phone format, delivery address, minimum order, and current availability.
- Create a four-digit order reference and an immutable in-page snapshot of names, quantities, current IQD prices, subtotal, configured delivery fee, total, COD, and customer details.
- Generate and test a properly encoded `wa.me` click-to-chat URL. Opening WhatsApp never means the store received the order; the page will instruct the customer to press Send in WhatsApp.
- Provide Copy Order Details and explicit handoff/cart-clearing choices. Do not automatically clear the cart.

## Protected administration
- Add email/password admin authentication and role checks enforced on the server and in database policies, with no public password or client-side secret.
- Use an `ADMIN_EMAILS` server secret to authorize initial admin account creation/role claiming; no credentials will be invented.
- Build responsive product/category management for 100+ items, including prices, units, descriptions, local/uploaded images, stock/availability, and featured status.
- Add editable settings for WhatsApp number, delivery fee, delivery zones, minimum order, delivery window, address, phone, and opening hours. Unknown values stay unset rather than being fabricated.
- Add private/admin-only writes and public read-only catalog access. Configure product-image storage and upload validation.

## Verification
- Update unit tests for cart arithmetic, totals, Iraqi checkout validation, order snapshots, and WhatsApp message/URL generation.
- Run all project tests and a production build, fix verified issues, and exercise the main storefront/admin flows at small iPhone widths where configuration permits.
- Do not publish or deploy.

## Remaining setup if blocked
- Report any backend, storage-policy, admin-email, or WhatsApp-number step that requires the user, with the exact setting needed.
