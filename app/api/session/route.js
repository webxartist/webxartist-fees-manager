import { NextResponse } from 'next/server';
import { isAuthed } from '../../../lib/auth';

export const dynamic = 'force-dynamic';

export async function GET() {
  return NextResponse.json({ authed: isAuthed() }, { status: isAuthed() ? 200 : 401 });
}
