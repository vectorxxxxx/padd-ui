"use client";

import { Button } from '@/components/ui/button';
import app, { auth } from '@/src/lib/firebaseClient';
import { onAuthStateChanged } from 'firebase/auth';
import { getDatabase, onValue, ref } from 'firebase/database';
import { Wallet } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

export default function BalanceButton() {
    const [uid, setUid] = useState<string | null>(auth.currentUser ? auth.currentUser.uid : null);
    const [balance, setBalance] = useState<number | null>(null);
    const [loading, setLoading] = useState(false);
    const router = useRouter();

    useEffect(() => {
        const unsub = onAuthStateChanged(auth, (u) => setUid(u ? u.uid : null));
        return () => unsub();
    }, []);

    useEffect(() => {
        if (!uid) {
            setBalance(null);
            return;
        }

        const db = getDatabase(app as any);
        const r = ref(db, `users/${uid}/balance`);
        setLoading(true);
        const unsub = onValue(r, (snap) => {
            const v = snap.val();
            const num = v == null ? null : (typeof v === 'string' ? Number(v) : Number(v));
            if (Number.isFinite(num)) setBalance(Number(num));
            else setBalance(v == null ? null : 0);
            setLoading(false);
        }, (err) => {
            console.error('Balance listener error', err);
            setLoading(false);
            setBalance(null);
        });

        return () => { try { unsub(); } catch (_) { /* ignore */ } };
    }, [uid]);

    // small helper: display integer values without decimals, show up to 3 decimal places otherwise
    const formatSol = (v: number) => {
        const n = Number(v);
        if (!Number.isFinite(n)) return '0';
        return n.toLocaleString(undefined, { maximumFractionDigits: 3, minimumFractionDigits: 0 });
    };

    // If not signed in, render nothing (the navbar will render login)
    if (!uid) return null;

    return (
        <Button variant="outline" className="gap-2" onClick={() => router.push('/profile')}>
            <Wallet className="h-4 w-4 text-muted-foreground" />
            <span className="text-sm font-mono">
                {loading ? '…' : (balance != null ? `${formatSol(balance)} SOL` : '0 SOL')}
            </span>
        </Button>
    );
}
