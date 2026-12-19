@AGENTS.md

# Mezuzah order site

Hebrew RTL, mobile-first shop for 3D-printed mezuzahs. No online payment yet. Admin under `/admin`.

## Stack and commands

Next.js 16 App Router, React 19, TypeScript, Tailwind 4, Supabase (publishable key only), Vercel.

`npm run dev` | `npm run build` | `npm run lint`. No tests yet.

## Database

- SQL files in `supabase/` are run by the user in the Supabase SQL Editor. Never run SQL yourself.
- Order: schema, settings, prices, cart-orders, parchments, fill-options, opening-promo. custom-design-requests: after schema.
- Do not re-run older files: they downgrade functions or drop grants. Put changes in a new idempotent file.
- Never use the `service_role` key.

## Business rules

- Money is integer agorot, computed in the database, never taken from the client.
- Orders keep snapshots of names and prices.
- Prices, promo and texts are edited in `/admin`; do not hard-code them.
- The promo counts all mezuzahs, never raises a price, never counts or discounts parchment.
- Custom design requests are quotes, separate from orders.

## Design

Cream, dark brown, subtle gold. Model photos on white, never cropped or stretched; no AI product images.

## Workflow

- Get approval before schema changes or large features.
- Pushing to `main` deploys to production.
- After UI changes check 375px and desktop.
- This is a live production site. Preserve existing working behavior.
- Before changing an existing user flow, inspect the current implementation first.
- Do not commit, push, deploy, install packages, or execute database changes without my explicit approval.
- For database changes, create a new SQL migration/file for me to review and run manually. Never modify an old SQL file as the deployment method.
- After a non-trivial change, use the appropriate ECC review/testing/security capabilities when relevant.
- Before proposing a production deployment, summarize exactly what changed and what was verified.
