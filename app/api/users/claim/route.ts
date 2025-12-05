import { getAdminDb } from '@/lib/firebaseAdmin';
import { isValidUsername, normalizeUsername } from '@/lib/userUtils';
import { NextResponse } from 'next/server';

export async function POST(req: Request) {
    try {
        const body = await req.json().catch(() => ({} as any));
        const username = String(body?.username ?? '').trim();
        const uid = String(body?.uid ?? '').trim();

        if (!isValidUsername(username)) {
            return NextResponse.json({ ok: false, reason: 'invalid_username' }, { status: 400 });
        }
        if (!uid) {
            return NextResponse.json({ ok: false, reason: 'missing_uid' }, { status: 400 });
        }

        const norm = normalizeUsername(username);
        const db = getAdminDb();
        const ref = db.ref(`/usernames/${norm}`);

        // transaction: set to uid only if currently null
        const res = await ref.transaction((current) => {
            if (current === null) return uid;
            return; // abort
        }, undefined, false);

        if (!res.committed) {
            return NextResponse.json({ ok: false, reason: 'taken' }, { status: 409 });
        }

        return NextResponse.json({ ok: true, username: norm });
    } catch (err: any) {
        console.error('/api/users/claim error', err);
        return NextResponse.json({ ok: false, reason: 'server_error', error: String(err?.message ?? err) }, { status: 500 });
    }
}
