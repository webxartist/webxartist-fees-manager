# WebXArtist Fees & Invoice Manager

Complete fees and invoice system for **WebXArtist Institute & Agency** (Mumbra) — student fees with monthly instalments, agency client invoices, payment receipts, WhatsApp one-tap reminders, UPI settings and CSV export.

**Stack:** Next.js + Tailwind CSS + JavaScript + MongoDB (Atlas free tier). Everything runs free.

## Run locally
```bash
npm install
cp .env.example .env.local   # paste your MONGODB_URI
npm run dev
```
Without `MONGODB_URI` the app runs in **sample mode** with seed data, so you can see the output first.

## Free MongoDB Atlas setup (5 minutes)
1. Go to https://www.mongodb.com/cloud/atlas/register and create a free account.
2. Create a **free M0 cluster** (512 MB, free forever).
3. **Database Access** → Add user, e.g. `webxartist`, set a password, role: Read and write to any database.
4. **Network Access** → Add IP Address → **Allow access from anywhere** (`0.0.0.0/0`) — needed for Vercel.
5. **Connect → Drivers** → copy the connection string, replace `<password>` with your password, and add the database name:
   `mongodb+srv://webxartist:<password>@cluster0.xxxxx.mongodb.net/webxartist_fees?retryWrites=true&w=majority`
6. In Vercel: Project → **Settings → Environment Variables** → add `MONGODB_URI` with that value → **Redeploy**.
7. Open the app — the dashboard note will say "Connected to MongoDB Atlas". First visit seeds the database automatically.

## Deploy on Vercel (free)
1. Push this repo to GitHub (`webxartist/webxartist-fees-manager`).
2. Vercel → **Add New → Project → Import** the repo. Framework: Next.js (auto).
3. Add `MONGODB_URI` environment variable (above), then Deploy.
4. Optional branded domain: Project → Settings → Domains → add `fees.webxartist.com`.
   Since webxartist.com DNS is on Vercel, the subdomain record is added in the same Vercel account.

## Data & backup
- Ledger is stored in MongoDB collection `ledger` (one document), seeded with the first student record.
- Use **Export CSV** on the dashboard anytime for an Excel backup.

Website by WebXArtist · www.webxartist.com

## Ads Leads (Google Ads + Meta Ads)
Institute and Agency both have an **Ads Leads** section with Google Ads / Meta Ads tabs,
status tracking (New → Contacted → Interested → Admission/Client), follow-up dates,
WhatsApp button, CSV/JSON import, and convert to Enquiry/Student (Institute) or
Lead/Client (Agency).

Automatic lead capture webhook: `POST /api/ads-lead?section=institute&source=google`
(or `section=agency&source=meta`). Set `ADS_LEAD_WEBHOOK_SECRET` in Vercel
Environment Variables and send the same value as the `x-webhook-secret` header,
Google Lead Form webhook key (`google_key`), or `?secret=`. Accepts generic JSON
`{name, phone, course/service, campaign, ad, note}`, Google `user_column_data`,
and Meta `field_data` payloads. Meta webhook verification uses
`META_WEBHOOK_VERIFY_TOKEN` (or the webhook secret). Never put the secret in chat/GitHub.
