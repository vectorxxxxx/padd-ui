import { getAdminDb } from '@/lib/firebaseAdmin';
import { isValidUsername, normalizeUsername } from '@/lib/userUtils';
import { NextResponse } from 'next/server';

// This endpoint ensures the username map points to the provided uid and
// writes a canonical profile at /users/{uid}. It will attempt an atomic
// transaction to claim the username if it's not already claimed by the same uid.
export async function POST(req: Request) {
    try {
        const body = await req.json().catch(() => ({} as any));
        const username = String(body?.username ?? '').trim();
        const uid = String(body?.uid ?? '').trim();
        const email = body?.email ? String(body.email) : '';
        const avatarUrl = body?.avatarUrl ? String(body.avatarUrl) : undefined;
        const bio = body?.bio ? String(body.bio) : undefined;

        if (!isValidUsername(username)) {
            return NextResponse.json({ ok: false, reason: 'invalid_username' }, { status: 400 });
        }
        if (!uid) {
            return NextResponse.json({ ok: false, reason: 'missing_uid' }, { status: 400 });
        }

        const norm = normalizeUsername(username);
        const db = getAdminDb();

        // transaction on /usernames/{norm}: if null -> set to uid; if equal uid -> ok; else abort
        const nameRef = db.ref(`/usernames/${norm}`);
        const txRes = await nameRef.transaction((current) => {
            if (current === null) return uid;
            if (current === uid) return uid; // already owned by this uid
            return; // abort
        }, undefined, false);

        if (!txRes.committed) {
            return NextResponse.json({ ok: false, reason: 'taken' }, { status: 409 });
        }

        // write profile under /users/{uid}
        const profileRef = db.ref(`/users/${uid}`);
        const now = Date.now();
        const profile = {
            username: norm,
            email: email || null,
            createdAt: now,
            avatarUrl: avatarUrl || null,
            bio: bio || null,
        };

        await profileRef.set(profile);

        return NextResponse.json({ ok: true, profile });
    } catch (err: any) {
        console.error('/api/users/create error', err);
        return NextResponse.json({ ok: false, reason: 'server_error', error: String(err?.message ?? err) }, { status: 500 });
    }
}
