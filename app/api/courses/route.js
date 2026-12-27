import { NextResponse } from 'next/server';
import { getDb, hasMongo } from '../../../lib/mongodb';
import { coursesOf } from '../../../lib/courses';
export const dynamic = 'force-dynamic';
// GET /api/courses — PUBLIC, returns only course catalogue (no ledger data),
// so the admission form preview matches admin-edited course details.
export async function GET() {
  let stored = null;
  if (hasMongo()) {
    try {
      const db = await getDb();
      const doc = await db.collection('ledger').findOne({ _id: 'main' }, { projection: { 'data.courses': 1 } });
      stored = doc && doc.data ? doc.data.courses : null;
    } catch (e) { stored = null; }
  }
  return NextResponse.json({ ok: true, courses: coursesOf({ courses: stored }) });
}
