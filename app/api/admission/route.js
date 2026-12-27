import { NextResponse } from 'next/server';
import { getDb, hasMongo } from '../../../lib/mongodb';
import { SEED } from '../../../lib/seed';

export const dynamic = 'force-dynamic';

// POST /api/admission — PUBLIC endpoint for the Online Admission Form.
// Safety: strict validation, honeypot field, per-IP rate limit, length caps,
// category whitelist. The response never contains any ledger data; the new
// enquiry is appended atomically with $push so concurrent admin saves and
// other admission submissions cannot overwrite each other.

const CATEGORIES = [
  'Web Development',
  '360 Digital Marketing',
  'Graphic Designing',
  'Core Concepts of Computer',
  'Regular Students',
];

// Basic in-memory rate limit: max 5 submissions per IP per 10 minutes.
// (Per server instance; enough to stop casual spam on this form.)
const hits = global._admissionHits || (global._admissionHits = new Map());
function rateLimited(ip) {
  const now = Date.now();
  const windowMs = 10 * 60 * 1000;
  const list = (hits.get(ip) || []).filter((t) => now - t < windowMs);
  if (list.length >= 5) { hits.set(ip, list); return true; }
  list.push(now);
  hits.set(ip, list);
  if (hits.size > 5000) { // keep the map from growing without bound
    for (const [k, v] of hits) if (!v.some((t) => now - t < windowMs)) hits.delete(k);
  }
  return false;
}

const clean = (v, max) => String(v == null ? '' : v).trim().slice(0, max);
const todayIST = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }); // YYYY-MM-DD

export async function POST(req) {
  const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim()
    || req.headers.get('x-real-ip') || 'unknown';
  if (rateLimited(ip)) {
    return NextResponse.json(
      { ok: false, error: 'Too many submissions. Please wait a few minutes and try again.' },
      { status: 429 }
    );
  }

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== 'object') {
    return NextResponse.json({ ok: false, error: 'Invalid submission.' }, { status: 400 });
  }

  // Honeypot: real visitors never see/fill this field. Pretend success so
  // bots do not learn anything, but save nothing.
  if (clean(body.website, 200)) return NextResponse.json({ ok: true });

  const name = clean(body.name, 80);
  const phone = clean(body.phone, 20).replace(/\D/g, '').replace(/^91(?=\d{10}$)/, '');
  const category = clean(body.category, 60);
  const course = clean(body.course, 100);
  const batch = clean(body.batch, 60);
  const address = clean(body.address, 160);
  const note = clean(body.note, 400);
  const aadharNumber = clean(body.aadharNumber, 20).replace(/\D/g, '');

  if (name.length < 2) {
    return NextResponse.json({ ok: false, error: 'Please enter the student full name.' }, { status: 400 });
  }
  if (!/^[6-9]\d{9}$/.test(phone)) {
    return NextResponse.json({ ok: false, error: 'Please enter a valid 10-digit WhatsApp number.' }, { status: 400 });
  }
  if (aadharNumber && !/^\d{12}$/.test(aadharNumber)) {
    return NextResponse.json({ ok: false, error: 'Please enter a valid 12-digit Aadhar number, or leave it blank.' }, { status: 400 });
  }
  if (!CATEGORIES.includes(category)) {
    return NextResponse.json({ ok: false, error: 'Please select a valid course category.' }, { status: 400 });
  }

  if (!hasMongo()) {
    return NextResponse.json(
      { ok: false, error: 'Online admission is temporarily unavailable. Please contact the institute on WhatsApp +91 81694 13149.' },
      { status: 503 }
    );
  }

  const noteParts = [];
  if (batch) noteParts.push('Preferred Batch/Time: ' + batch);
  if (address) noteParts.push('Address: ' + address);
  if (note) noteParts.push(note);

  const enquiry = {
    id: Date.now(),
    name,
    phone,
    course: course ? `${category} - ${course}` : category,
    category,
    courseName: course,
    batch,
    address,
    aadharNumber,
    date: todayIST(),
    status: 'New',
    source: 'Online Admission Form',
    note: noteParts.join('\n'),
  };

  try {
    const db = await getDb();
    const res = await db.collection('ledger').updateOne(
      { _id: 'main' },
      { $push: { 'data.enquiries': enquiry }, $set: { updatedAt: new Date() } }
    );
    if (!res.matchedCount) {
      // Ledger document does not exist yet: create it from the seed with
      // this enquiry included, same as GET /api/state would.
      await db.collection('ledger').insertOne({
        _id: 'main',
        data: { ...SEED, enquiries: [enquiry] },
        updatedAt: new Date(),
      });
    }
  } catch (e) {
    return NextResponse.json(
      { ok: false, error: 'Could not submit right now. Please try again, or contact the institute on WhatsApp +91 81694 13149.' },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true });
}

// Only POST is public. Anything else is not allowed and reveals nothing.
export async function GET() {
  return NextResponse.json({ ok: false, error: 'Method not allowed.' }, { status: 405 });
}
