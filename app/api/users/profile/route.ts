import { getAdminDb } from '@/lib/firebaseAdmin';
import { NextResponse } from 'next/server';

export async function GET(req: Request) {
    try {
        const url = new URL(req.url);
        const uid = url.searchParams.get('uid') || '';
        if (!uid) {
            return NextResponse.json({ ok: false, reason: 'missing_uid' }, { status: 400 });
        }

        const db = getAdminDb();
        const snap = await db.ref(`/users/${uid}`).get();
        if (!snap.exists()) {
            return NextResponse.json({ ok: false, reason: 'not_found' }, { status: 404 });
        }

        const profile = snap.val();
        return NextResponse.json({ ok: true, profile });
    } catch (err: any) {
        console.error('/api/users/profile error', err);
        return NextResponse.json({ ok: false, reason: 'server_error', error: String(err?.message ?? err) }, { status: 500 });
    }
}
