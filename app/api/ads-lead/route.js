import { NextResponse } from 'next/server';
import { getDb, hasMongo } from '../../../lib/mongodb';
import { SEED } from '../../../lib/seed';
import { parseAdsWebhook, normSection, normSource } from '../../../lib/ads-leads';

export const dynamic = 'force-dynamic';

// POST /api/ads-lead — webhook for Google Ads / Meta Ads lead forms.
// Auth: ADS_LEAD_WEBHOOK_SECRET env must be set, and the caller must send it
// as header `x-webhook-secret`, body `secret`/`google_key` (Google Lead Form
// webhook key), or `?secret=`. Without the env set the endpoint is disabled.
// Section/source via query or body: ?section=institute|agency&source=google|meta
// Examples:
//   Google institute: POST /api/ads-lead?section=institute&source=google
//   Meta agency:      POST /api/ads-lead?section=agency&source=meta
// Accepts generic JSON {name, phone, course/service, campaign, ad, note},
// Google user_column_data, and Meta field_data payloads. Lead is appended
// atomically to data.adsLeads; response never contains ledger data.
// GET handles Meta webhook verification (hub.challenge) when
// META_WEBHOOK_VERIFY_TOKEN (or the webhook secret) matches hub.verify_token.

const hits = global._adsLeadHits || (global._adsLeadHits = new Map());
function rateLimited(ip) {
  const now = Date.now(), windowMs = 10 * 60 * 1000;
  const list = (hits.get(ip) || []).filter((t) => now - t < windowMs);
  if (list.length >= 60) { hits.set(ip, list); return true; }
  list.push(now); hits.set(ip, list);
  if (hits.size > 5000) for (const [k, v] of hits) if (!v.some((t) => now - t < windowMs)) hits.delete(k);
  return false;
}
const todayIST = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

export async function GET(req) {
  const url = new URL(req.url);
  const mode = url.searchParams.get('hub.mode');
  const token = url.searchParams.get('hub.verify_token');
  const challenge = url.searchParams.get('hub.challenge');
  const expected = process.env.META_WEBHOOK_VERIFY_TOKEN || process.env.ADS_LEAD_WEBHOOK_SECRET;
  if (mode === 'subscribe' && expected && token === expected && challenge) {
    return new Response(challenge, { status: 200, headers: { 'Content-Type': 'text/plain' } });
  }
  return NextResponse.json({ ok: false, error: 'Method not allowed.' }, { status: 405 });
}

export async function POST(req) {
  const secret = process.env.ADS_LEAD_WEBHOOK_SECRET;
  if (!secret) {
    return NextResponse.json({ ok: false, error: 'Ads lead webhook is not configured.' }, { status: 503 });
  }
  const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || req.headers.get('x-real-ip') || 'unknown';
  if (rateLimited(ip)) return NextResponse.json({ ok: false, error: 'Too many requests.' }, { status: 429 });

  const url = new URL(req.url);
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== 'object') {
    return NextResponse.json({ ok: false, error: 'Invalid submission.' }, { status: 400 });
  }
  const given = req.headers.get('x-webhook-secret') || body.secret || body.google_key || url.searchParams.get('secret') || '';
  if (given !== secret) {
    return NextResponse.json({ ok: false, error: 'Unauthorized.' }, { status: 401 });
  }
  if (!hasMongo()) {
    return NextResponse.json({ ok: false, error: 'Database unavailable.' }, { status: 503 });
  }

  const lead = parseAdsWebhook(body, {
    section: normSection(url.searchParams.get('section') || body.section),
    source: normSource(url.searchParams.get('source') || body.source),
    date: todayIST(),
    id: Date.now(),
  });
  if (!lead.name && !lead.phone) {
    return NextResponse.json({ ok: false, error: 'Lead name or phone required.' }, { status: 400 });
  }

  try {
    const db = await getDb();
    if (lead.externalId) {
      const dup = await db.collection('ledger').findOne(
        { _id: 'main', 'data.adsLeads.externalId': lead.externalId },
        { projection: { _id: 1 } }
      );
      if (dup) return NextResponse.json({ ok: true, duplicate: true });
    }
    const res = await db.collection('ledger').updateOne(
      { _id: 'main' },
      { $push: { 'data.adsLeads': lead }, $set: { updatedAt: new Date() } }
    );
    if (!res.matchedCount) {
      await db.collection('ledger').insertOne({
        _id: 'main', data: { ...SEED, adsLeads: [lead] }, updatedAt: new Date(),
      });
    }
  } catch (e) {
    return NextResponse.json({ ok: false, error: 'Could not save lead.' }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
