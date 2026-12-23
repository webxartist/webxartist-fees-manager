import { NextResponse } from 'next/server';
import { getDb, hasMongo } from '../../../lib/mongodb';

export const dynamic = 'force-dynamic';

// POST /api/student-portal — PUBLIC but strictly data-minimised.
// Student enters Student ID + WhatsApp number; both must match the same
// student record. Response contains ONLY that student's name, course,
// fees paid/remaining, next due and attendance %. Nothing else from the
// ledger is ever returned. Basic per-IP rate limit included.

const hits = global._portalHits || (global._portalHits = new Map());
function rateLimited(ip) {
  const now = Date.now();
  const windowMs = 10 * 60 * 1000;
  const list = (hits.get(ip) || []).filter((t) => now - t < windowMs);
  if (list.length >= 10) { hits.set(ip, list); return true; }
  list.push(now);
  hits.set(ip, list);
  if (hits.size > 5000) {
    for (const [k, v] of hits) if (!v.some((t) => now - t < windowMs)) hits.delete(k);
  }
  return false;
}

const digits10 = (v) => String(v || '').replace(/\D/g, '').replace(/^91(?=\d{10}$)/, '');
const normId = (v) => String(v || '').trim().toLowerCase().replace(/\s+/g, '');

export async function POST(req) {
  const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim()
    || req.headers.get('x-real-ip') || 'unknown';
  if (rateLimited(ip)) {
    return NextResponse.json({ ok: false, error: 'Too many attempts. Please wait a few minutes and try again.' }, { status: 429 });
  }
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== 'object') {
    return NextResponse.json({ ok: false, error: 'Invalid request.' }, { status: 400 });
  }
  const studentId = normId(body.studentId);
  const phone = digits10(body.phone);
  if (!studentId || !/^[6-9]\d{9}$/.test(phone)) {
    return NextResponse.json({ ok: false, error: 'Please enter your Student ID and valid 10-digit WhatsApp number.' }, { status: 400 });
  }
  if (!hasMongo()) {
    return NextResponse.json({ ok: false, error: 'Student portal is temporarily unavailable. Please contact the institute on WhatsApp +91 81694 13149.' }, { status: 503 });
  }

  let data;
  try {
    const db = await getDb();
    const doc = await db.collection('ledger').findOne({ _id: 'main' });
    data = (doc && doc.data) || {};
  } catch (e) {
    return NextResponse.json({ ok: false, error: 'Could not load your details right now. Please try again shortly.' }, { status: 500 });
  }

  const people = Array.isArray(data.people) ? data.people : [];
  // Student ID may be stored as studentId/code, in the address field from
  // older data entry (e.g. RG015), or be the internal numeric id.
  const idMatches = (p) => [p.studentId, p.code, p.address, p.id]
    .some((v) => v != null && normId(v) === studentId);
  const student = people.find((p) => p && p.kind !== 'client' && digits10(p.phone) === phone && idMatches(p));
  if (!student) {
    // Generic message: do not reveal whether ID or number was wrong.
    return NextResponse.json({ ok: false, error: 'Student ID or WhatsApp number did not match. Please check and try again.' }, { status: 404 });
  }

  const invoices = (Array.isArray(data.invoices) ? data.invoices : [])
    .filter((i) => i.personId === student.id)
    .sort((a, b) => (a.due || '').localeCompare(b.due || ''));
  const payments = Array.isArray(data.payments) ? data.payments : [];
  const paidOf = (invId) => payments.filter((p) => p.invoiceId === invId).reduce((s, p) => s + Number(p.amount || 0), 0);
  const total = invoices.reduce((s, i) => s + Number(i.amount || 0), 0);
  const paid = invoices.reduce((s, i) => s + paidOf(i.id), 0);
  const next = invoices.find((i) => Number(i.amount || 0) - paidOf(i.id) > 0);

  let present = 0, marked = 0;
  (Array.isArray(data.attendance) ? data.attendance : []).forEach((day) => {
    const r = day && day.records && day.records[student.id];
    if (r === 'P' || r === 'A') { marked += 1; if (r === 'P') present += 1; }
  });

  return NextResponse.json({
    ok: true,
    student: {
      name: student.name || '',
      course: student.course || student.category || '',
      batch: student.batch || '',
      durationMonths: Number(student.durationMonths) || null,
      status: student.status === 'Completed' ? 'Completed' : 'Active',
      totalFees: total,
      paid,
      remaining: Math.max(0, total - paid),
      nextDue: next ? { date: next.due || '', amount: Number(next.amount || 0) - paidOf(next.id) } : null,
      attendancePercent: marked ? Math.round((present / marked) * 100) : null,
      attendanceMarkedDays: marked,
    },
  });
}

export async function GET() {
  return NextResponse.json({ ok: false, error: 'Method not allowed.' }, { status: 405 });
}
