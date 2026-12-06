# Business OMS — White-Label

An open-source, white-label Order Management System: admin dashboard, point of sale, inventory, accounting, deliveries, an online storefront, and a Windows desktop app. Rebrand it to any company without touching the code — a first-run setup screen collects the company name, logo and contact details and applies them across the whole system.

## What you get

- **Admin dashboard & OMS** — orders, invoices, quotations, contracts, inventory, purchases, suppliers, transfers, accounting, reports, users & roles, audit logs.
- **Point of Sale (POS)** — barcode scanning, shifts, thermal receipts, held orders.
- **Online store** — a full public storefront with cart, WhatsApp checkout, promotions, coupons, bundles and CMS pages, all manageable from the admin.
- **Delivery management** — drivers, live tracking links, route planning.
- **Desktop app (Windows)** — Electron app with a local database, offline mode, automatic backups and optional cloud sync.
- **AI tools** — copilot, invoice scanning, quotation generation (optional, bring your own API key).
- **Arabic / English** — full RTL support throughout.

## Rebranding (no coding required)

On first run, the app shows a setup screen asking for:

- Company logo (PNG/JPG/SVG)
- Company name (Arabic & English)
- Phone, WhatsApp, email
- Address (Arabic & English)
- CR / VAT numbers
- Accent color

These details flow into invoices, delivery notes, letterheads, the online store, emails and the desktop app. Everything remains editable later from **Settings**. Letterhead images (header, footer, stamp, signature) can be replaced with your own artwork from Settings as well.

## Tech stack

- React 19 + Vite + TypeScript
- Supabase (PostgreSQL) as the cloud backend
- Electron for the desktop app
- Tailwind CSS, Framer Motion, Lucide icons

## Quick start

### 1. Create a free Supabase project

1. Create a project at [supabase.com](https://supabase.com) (free tier is enough).
2. In the SQL editor, run the migration files from [`supabase/migrations`](./supabase/migrations) in order.
3. Copy your project URL and anon (public) key from Project Settings → API.

### 2. Configure environment variables

```bash
cp .env.example .env
```

| Variable | Description |
| --- | --- |
| `VITE_SUPABASE_URL` | Your Supabase project URL |
| `VITE_SUPABASE_ANON_KEY` | Your Supabase anon key |
| `VITE_OMS_DATA_BACKEND` | `supabase` (cloud) |
| `VITE_STOREFRONT_ORIGIN` | Public store URL (optional; used for shared invoice/tracking links) |
| `VITE_OMS_ORIGIN` | Admin app URL (optional) |

### 3. Run the web app

```bash
npm install
npm run dev
```

Deploy to Vercel (free tier): import this repository and add the environment variables above in Project Settings.

### 4. Build the desktop app (Windows)

```bash
npm run desktop:dist
```

The installer is produced under `src/desktop/dist/`.

## License

MIT — see [LICENSE](./LICENSE). You may use, rebrand, modify and sell deployments of this system.
