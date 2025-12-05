"use client";

import { Button } from '@/components/ui/button';
import { isValidUsername, normalizeUsername } from '@/lib/userUtils';
import app, { auth } from '@/src/lib/firebaseClient';
import { getDatabase, onValue, ref } from 'firebase/database';
// Use profile-stored balance (from Firebase) instead of wallet adapter balance
import { signOut as fbSignOut, onAuthStateChanged, updateProfile, type User } from 'firebase/auth';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';

export default function ProfilePage() {
    const [user, setUser] = useState<User | null>(null);
    const router = useRouter();
    const [editing, setEditing] = useState(false);
    const [usernameInput, setUsernameInput] = useState('');
    const [saving, setSaving] = useState(false);
    const [firebaseBalance, setFirebaseBalance] = useState<number | null>(null);
    const [requestingFunds, setRequestingFunds] = useState(false);

    useEffect(() => {
        const unsub = onAuthStateChanged(auth, (u) => setUser(u));
        return () => unsub();
    }, []);

    useEffect(() => {
        // if user logged in, fetch profile to prefill fields (includes stored balance)
        let mounted = true;
        (async () => {
            try {
                if (!user) return;
                const id = user.uid;
                const base = (typeof window !== 'undefined' && (window as any).__NEXT_DATA__?.env?.NEXT_PUBLIC_API_URL)
                    ? (window as any).__NEXT_DATA__.env.NEXT_PUBLIC_API_URL
                    : (process && (process.env as any).NEXT_PUBLIC_API_URL) || '';
                const url = base ? `${base.replace(/\/$/, '')}/api/users/profile?uid=${encodeURIComponent(id)}` : `/api/users/profile?uid=${encodeURIComponent(id)}`;
                const res = await fetch(url);
                if (!res.ok) return;
                const json = await res.json().catch(() => null);
                const profile = json?.profile || null;
                if (!mounted) return;
                setUsernameInput(profile?.username ?? '');
                // read stored balance from profile (assume it's in SOL)
                setFirebaseBalance(profile?.balance ?? null);
            } catch (err) {
                // ignore
            }
        })();
        return () => { mounted = false; };
    }, [user]);

    // Listen to realtime changes in the user's stored balance via Realtime DB
    useEffect(() => {
        if (!user) {
            setFirebaseBalance(null);
            return;
        }
        const db = getDatabase(app as any);
        const r = ref(db, `users/${user.uid}/balance`);
        const unsub = onValue(r, (snap) => {
            const v = snap.val();
            const num = v == null ? null : (typeof v === 'string' ? Number(v) : Number(v));
            if (Number.isFinite(num)) setFirebaseBalance(Number(num));
            else setFirebaseBalance(v == null ? null : 0);
        }, (err) => {
            console.error('profile balance listener error', err);
        });

        return () => { try { unsub(); } catch (_) { } };
    }, [user]);

    const handleLogout = async () => {
        try {
            await fbSignOut(auth);
            router.push('/');
            // reload to clear any sensitive client state
            window.location.reload();
        } catch (err) {
            console.error('Sign out failed', err);
        }
    };

    const handleSaveProfile = async () => {
        if (!user) return;
        const uid = user.uid;
        const raw = usernameInput ?? '';
        if (!isValidUsername(raw)) {
            toast.error('Invalid username (3-30 chars, letters/numbers/._-)');
            return;
        }
        const norm = normalizeUsername(raw);
        setSaving(true);
        try {
            const res = await fetch('/api/users/change', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ uid, username: norm }),
            });
            const j = await res.json().catch(() => ({}));
            if (!res.ok || !j?.ok) {
                const reason = j?.reason || j?.error || 'unknown';
                toast.error(`Update failed: ${reason}`);
                setSaving(false);
                return;
            }

            // update Firebase Auth displayName for convenience
            try {
                await updateProfile(auth.currentUser as any, { displayName: norm });
            } catch (e) {
                // ignore failures here
            }

            toast.success('Profile updated');
            setEditing(false);
        } catch (err) {
            console.error('save profile error', err);
            toast.error('Network error');
        } finally {
            setSaving(false);
        }
    };

    const handleRequestFunds = async () => {
        if (!user) {
            toast.error('Please sign in to request funds');
            return;
        }
        setRequestingFunds(true);
        try {
            // Send the uid in the body to match the username-change API pattern
            const res = await fetch('/api/wallet/request-funds', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ uid: user.uid }),
            });
            const j = await res.json().catch(() => ({}));
            if (res.ok && j?.ok) {
                toast.success('Request submitted');
                // update local displayed balance if returned
                if (j?.newBalance != null) setFirebaseBalance(Number(j.newBalance));
            } else if (j?.reason === 'max_reached') {
                // show a clear error popup when user already at max and log for debugging
                console.debug('[profile] request-funds max_reached', { status: res.status, body: j });
                if (j?.currentBalance != null) setFirebaseBalance(Number(j.currentBalance));
                // use error variant so it is prominent
                toast.error('Maximum balance reached', { description: 'Your stored balance is already at the 20 SOL cap.' });
            } else {
                const reason = j?.reason || j?.error || 'failed';
                toast.error(`Request failed: ${reason}`);
            }
        } catch (err) {
            console.error('request funds error', err);
            toast.error('Network error');
        } finally {
            setRequestingFunds(false);
        }
    };

    const formatSol = (v: number | null) => {
        const n = v == null ? 0 : Number(v);
        if (!Number.isFinite(n)) return '0';
        return n.toLocaleString(undefined, { maximumFractionDigits: 3, minimumFractionDigits: 0 });
    };

    return (
        <div className="max-w-3xl mx-auto py-8 px-4">
            <h1 className="text-2xl font-semibold">Profile</h1>
            <p className="text-sm text-muted-foreground mt-1">Manage your account</p>
            <div className="mt-6 rounded-2xl border border-border/60 bg-panel/60 p-6">
                <div className="flex items-center gap-4">
                    <div className="h-16 w-16 rounded-full bg-border/40 flex items-center justify-center text-lg font-semibold">
                        {usernameInput ? (usernameInput[0].toUpperCase() || '?') : (user?.email ? (user.email[0].toUpperCase() || '?') : '?')}
                    </div>
                    <div>
                        <div className="text-lg font-medium flex items-baseline gap-3">
                            <div>{usernameInput ? `@${usernameInput}` : (user?.displayName ?? user?.email ?? 'Unknown user')}</div>
                            <div className="text-sm text-muted-foreground font-mono">{formatSol(firebaseBalance)} SOL</div>
                            <Button variant="outline" disabled={!user || requestingFunds} onClick={handleRequestFunds}>
                                {requestingFunds ? 'Requesting…' : 'Request funds'}
                            </Button>
                        </div>
                        <div className="text-xs text-muted-foreground mt-1 font-mono">UID: {user?.uid ?? '-'}</div>
                    </div>
                </div>
                <div className="mt-6">
                    {!editing && (
                        <div className="flex gap-3">
                            <Button variant="outline" onClick={() => router.push('/vaults')}>My Vaults</Button>
                            <Button variant="default" onClick={() => setEditing(true)}>Edit profile</Button>
                            <Button variant="ghost" onClick={handleLogout}>Logout</Button>
                        </div>
                    )}

                    {editing && (
                        <div className="space-y-3">
                            <div>
                                <label className="text-xs text-muted-foreground">Username</label>
                                <input className="mt-1 w-full p-2 rounded-md border" value={usernameInput} onChange={(e) => setUsernameInput(e.target.value)} />
                            </div>
                            {/* Bio removed per request */}
                            <div className="flex gap-2">
                                <Button variant="default" onClick={handleSaveProfile} disabled={saving}>{saving ? 'Saving…' : 'Save'}</Button>
                                <Button variant="outline" onClick={() => setEditing(false)} disabled={saving}>Cancel</Button>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
