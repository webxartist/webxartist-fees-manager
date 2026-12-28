import { NextResponse } from 'next/server';
import { getDb, hasMongo } from '../../../lib/mongodb';
import { SEED } from '../../../lib/seed';
import { isAuthed } from '../../../lib/auth';

const unauthorized = () => NextResponse.json({ ok: false, error: 'Login required.' }, { status: 401 });

export const dynamic = 'force-dynamic';

// GET /api/state -> whole ledger. Without MONGODB_URI, returns seed sample
// so the app works before MongoDB Atlas is set up.
export async function GET() {
  if (!isAuthed()) return unauthorized();
  if (!hasMongo()) {
    return NextResponse.json({ mode: 'sample', data: SEED });
  }
  try {
    const db = await getDb();
    const doc = await db.collection('ledger').findOne({ _id: 'main' });
    if (!doc) {
      await db.collection('ledger').insertOne({ _id: 'main', data: SEED, updatedAt: new Date() });
      return NextResponse.json({ mode: 'mongodb', data: SEED });
    }
    return NextResponse.json({ mode: 'mongodb', data: doc.data });
  } catch (e) {
    // Never fall back to sample data here: if the admin then saved, the
    // sample ledger would overwrite the real MongoDB data.
    return NextResponse.json({ ok: false, error: 'Database connection failed. Please try again shortly.' }, { status: 500 });
  }
}

// POST /api/state { data } -> save whole ledger to MongoDB.
export async function POST(req) {
  if (!isAuthed()) return unauthorized();
  const body = await req.json().catch(() => null);
  if (!body || !body.data) return NextResponse.json({ ok: false, error: 'Missing data' }, { status: 400 });
  if (!hasMongo()) {
    return NextResponse.json({ ok: true, mode: 'sample', note: 'MONGODB_URI not set; data kept in browser only.' });
  }
  try {
    const db = await getDb();
    // Protect public Online Admission Form submissions: if the admin browser
    // loaded the ledger before a new admission enquiry arrived, its whole-
    // ledger save must not wipe that enquiry. Server enquiries whose id is
    // missing from the incoming data are kept (incoming wins for same id,
    // so status changes and deletes of known enquiries still work — a delete
    // in a fresh session removes it; only unseen new enquiries are preserved).
    const existing = await db.collection('ledger').findOne(
      { _id: 'main' }, { projection: { 'data.enquiries': 1, 'data.adsLeads': 1 } }
    );
    const incoming = Array.isArray(body.data.enquiries) ? body.data.enquiries : [];
    const incomingIds = new Set(incoming.map((e) => e && e.id));
    // knownEnquiryIds = enquiry ids the admin browser had loaded. A server
    // enquiry in that set but missing from incoming was deleted on purpose;
    // one outside that set arrived after load and must be preserved.
    const knownIds = Array.isArray(body.knownEnquiryIds) ? new Set(body.knownEnquiryIds) : null;
    const serverOnly = (existing && existing.data && Array.isArray(existing.data.enquiries)
      ? existing.data.enquiries : [])
      .filter((e) => e && e.source === 'Online Admission Form' && !incomingIds.has(e.id)
        && (!knownIds || !knownIds.has(e.id)));
    // Same protection for Ads Leads arriving via /api/ads-lead webhook while
    // the admin browser is open: unseen server ads leads are preserved.
    const incomingAds = Array.isArray(body.data.adsLeads) ? body.data.adsLeads : [];
    const incomingAdsIds = new Set(incomingAds.map((e) => e && e.id));
    const knownAdsIds = Array.isArray(body.knownAdsLeadIds) ? new Set(body.knownAdsLeadIds) : null;
    const serverOnlyAds = (existing && existing.data && Array.isArray(existing.data.adsLeads)
      ? existing.data.adsLeads : [])
      .filter((e) => e && !incomingAdsIds.has(e.id) && (!knownAdsIds || !knownAdsIds.has(e.id)));
    let data = serverOnly.length
      ? { ...body.data, enquiries: [...incoming, ...serverOnly] }
      : body.data;
    if (serverOnlyAds.length) data = { ...data, adsLeads: [...incomingAds, ...serverOnlyAds] };
    await db.collection('ledger').updateOne(
      { _id: 'main' },
      { $set: { data, updatedAt: new Date() } },
      { upsert: true }
    );
    return NextResponse.json({ ok: true, mode: 'mongodb' });
  } catch (e) {
    return NextResponse.json({ ok: false, error: 'MongoDB save failed.' }, { status: 500 });
  }
}
