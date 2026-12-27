import { NextResponse } from 'next/server';
import { getDb, hasMongo } from '../../../lib/mongodb';
import { currentBill, todayIST } from '../../../lib/billing';
import { coursesOf } from '../../../lib/courses';
import { trackingProgress } from '../../../lib/tracking';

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
// Alphanumeric-only ID normalization: "WD-004", "wd 004" and "WD004" all match.
const normId = (v) => String(v || '').toLowerCase().replace(/[^a-z0-9]/g, '');

// Stored phone fields may hold extra text/digits (country code, a second
// number, separators). Match if any digit sequence in the stored value
// ends with or contains the entered 10 digits.
function phoneMatches(person, phone) {
  const fields = [person.phone, person.whatsapp, person.mobile, person.contact, person.phoneNumber];
  return fields.some((v) => {
    if (v == null) return false;
    const raw = String(v);
    const sequences = raw.match(/\d+/g) || [];
    const allDigits = raw.replace(/\D/g, '');
    if (allDigits) sequences.push(allDigits);
    return sequences.some((s) => s === phone || s.endsWith(phone) || s.includes(phone));
  });
}

// Student ID may be stored as studentId/code, inside the address field from
// older data entry (e.g. "RG015, Shibli Nagar"), in batch/other text, or be
// the internal id. Match exact normalized value OR the ID appearing as a
// substring of the alphanumeric-normalized value. Name is never used.
function idMatches(person, studentId) {
  if (studentId.length < 3) return false;
  const preferred = [person.studentId, person.code, person.address, person.batch, person.id];
  const rest = Object.entries(person)
    .filter(([k, v]) => k !== 'name' && (typeof v === 'string' || typeof v === 'number'))
    .map(([, v]) => v);
  return [...preferred, ...rest].some((v) => {
    if (v == null) return false;
    const n = normId(v);
    return n === studentId || (n.length > studentId.length && n.includes(studentId));
  });
}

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
  const student = people.find((p) => p && p.kind !== 'client' && phoneMatches(p, phone) && idMatches(p, studentId));
  if (!student) {
    // Generic message: do not reveal whether ID or number was wrong.
    return NextResponse.json({ ok: false, error: 'Student ID or WhatsApp number did not match. Please check and try again.' }, { status: 404 });
  }

  const invoices = (Array.isArray(data.invoices) ? data.invoices : [])
    .filter((i) => i.personId === student.id)
    .sort((a, b) => (a.due || '').localeCompare(b.due || '') || a.id - b.id);
  const payments = Array.isArray(data.payments) ? data.payments : [];
  const invIds = new Set(invoices.map((i) => i.id));
  const total = invoices.reduce((s, i) => s + Number(i.amount || 0), 0);
  const paid = payments.filter((pay) => invIds.has(pay.invoiceId))
    .reduce((s, pay) => s + Number(pay.amount || 0), 0);
  // Payment allocation waterfall (same as admin app): payments pooled and
  // applied oldest instalment first; excess on an early instalment covers
  // the next ones. No negative balance; overpay beyond total = credit.
  let pool = paid;
  const allocated = invoices.map((inv) => {
    const amt = Number(inv.amount || 0);
    const alloc = Math.max(0, Math.min(amt, pool));
    pool -= alloc;
    return { inv, balance: Math.max(0, amt - alloc) };
  });
  const nextAlloc = allocated.find((a) => a.balance > 0) || null;
  const next = nextAlloc ? nextAlloc.inv : null;
  const bill = currentBill(allocated.map((a) => ({ ...a.inv, balance: a.balance })), todayIST());
  const credit = Math.max(0, paid - total);

  const prog = trackingProgress(student, coursesOf(data));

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
      advanceCredit: credit,
      nextDue: next ? { date: next.due || '', amount: nextAlloc.balance } : null,
      currentBill: bill.totalPayable > 0 ? {
        previousPending: bill.previousAmount, previousMonths: bill.previousMonths,
        currentAmount: bill.currentAmount, totalPayable: bill.totalPayable,
        dueDate: bill.currentDue, status: bill.status, payableMonths: bill.payableMonths,
      } : null,
      courseProgress: prog.total > 0 ? {
        courseTitle: prog.courseTitle, pct: prog.pct,
        completed: prog.completed, total: prog.total, remaining: prog.remaining,
        completedTopics: prog.completedTopics, remainingTopics: prog.remainingTopics,
      } : null,
      attendancePercent: marked ? Math.round((present / marked) * 100) : null,
      attendanceMarkedDays: marked,
    },
  });
}

export async function GET() {
  return NextResponse.json({ ok: false, error: 'Method not allowed.' }, { status: 405 });
}
