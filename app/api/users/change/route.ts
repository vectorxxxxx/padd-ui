import { getAdminDb } from '@/lib/firebaseAdmin';
import { isValidUsername, normalizeUsername } from '@/lib/userUtils';
import { NextResponse } from 'next/server';

export async function POST(req: Request) {
    try {
        const body = await req.json().catch(() => ({} as any));
        const newUsername = String(body?.username ?? '').trim();
        const uid = String(body?.uid ?? '').trim();

        if (!isValidUsername(newUsername)) {
            return NextResponse.json({ ok: false, reason: 'invalid_username' }, { status: 400 });
        }
        if (!uid) {
            return NextResponse.json({ ok: false, reason: 'missing_uid' }, { status: 400 });
        }

        const normNew = normalizeUsername(newUsername);
        const db = getAdminDb();

        // Attempt to claim the new username atomically. Succeeds if currently null
        // or already owned by this uid.
        const newRef = db.ref(`/usernames/${normNew}`);
        const txRes = await newRef.transaction((current) => {
            if (current === null) return uid;
            if (current === uid) return uid;
            return; // abort
        }, undefined, false);

        if (!txRes.committed) {
            return NextResponse.json({ ok: false, reason: 'taken' }, { status: 409 });
        }

        // Read current profile to find old username (if any)
        const profileSnap = await db.ref(`/users/${uid}`).get();
        const profile = profileSnap.exists() ? profileSnap.val() : null;
        const oldUsername = profile?.username ? String(profile.username) : null;

        // Prepare multi-location update: set /users/{uid}/username and remove
        // old /usernames/{old} mapping only if it points to this uid.
        const updates: Record<string, any> = {};
        updates[`/users/${uid}/username`] = normNew;

        if (oldUsername) {
            const oldNorm = normalizeUsername(oldUsername);
            if (oldNorm !== normNew) {
                const oldRef = await db.ref(`/usernames/${oldNorm}`).get();
                if (oldRef.exists() && String(oldRef.val()) === uid) {
                    updates[`/usernames/${oldNorm}`] = null;
                }
            }
        }

        await db.ref().update(updates);

        return NextResponse.json({ ok: true, username: normNew });
    } catch (err: any) {
        console.error('/api/users/change error', err);
        return NextResponse.json({ ok: false, reason: 'server_error', error: String(err?.message ?? err) }, { status: 500 });
    }
}
