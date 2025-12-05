"use client";
import firebaseApp from '@/src/lib/firebaseClient';
import { get, getDatabase, off, onValue, ref } from 'firebase/database';
import { useEffect, useRef, useState } from 'react';

type PosItem = {
    id: string;
    uid?: string | null;
    vaultId?: string | null;
    vaultName?: string | null;
    posId?: string | null;
    status?: string | null; // OPEN | CLOSED | LIQUIDATED
    side?: string | null; // LONG | SHORT
    collateralSol?: number | null;
    borrowedSol?: number | null;
    totalSol?: number | null;
    sizeToken?: number | null;
    entryPriceUsd?: number | null;
    entryTs?: number | null;
};

function formatSol(val: number | string | null | undefined): string {
    if (val === null || val === undefined) return '';
    const asNum = typeof val === 'string' ? (val === '' ? NaN : Number(val)) : Number(val);
    if (!Number.isFinite(asNum)) return String(val ?? '');
    if (Math.abs(asNum - Math.round(asNum)) < 1e-9) return String(Math.round(asNum));
    return asNum.toFixed(9).replace(/\.?(0+)$/, '').replace(/\.?0+$/, '');
}

function formatSize(val: number | string | null | undefined): string {
    if (val === null || val === undefined) return '';
    const asNum = typeof val === 'string' ? (val === '' ? NaN : Number(val)) : Number(val);
    if (!Number.isFinite(asNum)) return String(val ?? '');
    // show whole integer for size/supply per request
    return String(Math.round(asNum));
}

function formatRelativeTime(tsSeconds: number | null | undefined): string {
    if (!tsSeconds || !Number.isFinite(Number(tsSeconds))) return '';
    const nowSec = Math.floor(Date.now() / 1000);
    const t = Math.floor(Number(tsSeconds));
    let diff = nowSec - t;
    if (diff < 0) diff = 0;
    if (diff < 5) return 'now';
    if (diff < 60) return `${diff}secs`;
    const mins = Math.floor(diff / 60);
    if (mins < 60) return `${mins}mins`;
    const hrs = Math.floor(diff / 3600);
    if (hrs < 24) return `${hrs}hrs`;
    const days = Math.floor(diff / 86400);
    return `${days}days`;
}

import TrenchesLivePanel from './TrenchesLivePanel';

export default function LiveTrades({ }: {}) {
    const [items, setItems] = useState<PosItem[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const db = getDatabase(firebaseApp as any);
        const refPos = ref(db, 'positions');

        const vaultMetaCache: Record<string, string | null> = {};
        const ensureVaultName = async (mint: string) => {
            if (!mint) return null;
            if (mint in vaultMetaCache) return vaultMetaCache[mint];
            try {
                const snap = await get(ref(db, `/vaults/${mint}`));
                if (snap && snap.exists()) {
                    const v = snap.val();
                    const name = v?.name ?? v?.displayName ?? v?.symbol ?? null;
                    vaultMetaCache[mint] = name;
                    return name;
                }
            } catch (e) {
                // ignore
            }
            vaultMetaCache[mint] = null;
            return null;
        };

        const handle = async (snap: any) => {
            setLoading(true);
            const val = snap.val();
            if (!val) {
                setItems([]);
                setLoading(false);
                return;
            }
            const out: PosItem[] = [];
            // shape: { uid: { mint: { posId: posObj } } }
            for (const uid of Object.keys(val)) {
                const userNode = val[uid];
                if (!userNode || typeof userNode !== 'object') continue;
                for (const mint of Object.keys(userNode)) {
                    const mintNode = userNode[mint];
                    if (!mintNode || typeof mintNode !== 'object') continue;
                    for (const posId of Object.keys(mintNode)) {
                        const p = mintNode[posId];
                        if (!p || typeof p !== 'object') continue;
                        const collateral = Number(p.collateralSol ?? p.collateral ?? p.collateral_sol ?? NaN);
                        const borrowed = Number(p.borrowSol ?? p.borrow_sol ?? p.borrowed ?? NaN);
                        const total = Number((!isNaN(collateral) ? collateral : 0) + (!isNaN(borrowed) ? borrowed : 0));
                        const sizeToken = (p.sizeToken != null) ? Number(p.sizeToken) : (p.size_token != null ? Number(p.size_token) : null);
                        const entryPrice = (p.entryPriceUsd != null) ? Number(p.entryPriceUsd) : (p.entryPriceUsd ?? p.entryPrice ?? null);
                        const entryTsRaw = p.entryTs ?? p.entry_ts ?? p.entryTs;
                        const entryTs = entryTsRaw ? (Number(entryTsRaw) > 1e10 ? Math.floor(Number(entryTsRaw) / 1000) : Math.floor(Number(entryTsRaw))) : null;
                        const vaultName = await ensureVaultName(mint);

                        // Always emit an OPEN row using the position's entry timestamp
                        out.push({
                            id: `${uid}-${mint}-${posId}-open`,
                            uid,
                            vaultId: mint,
                            vaultName: vaultName ?? null,
                            posId,
                            status: 'OPEN',
                            side: (p.side ?? p.position ?? p.direction ?? '').toString(),
                            collateralSol: Number.isFinite(collateral) ? collateral : null,
                            borrowedSol: Number.isFinite(borrowed) ? borrowed : null,
                            totalSol: Number.isFinite(total) ? total : null,
                            sizeToken: Number.isFinite(Number(sizeToken)) ? Number(sizeToken) : null,
                            entryPriceUsd: Number.isFinite(Number(entryPrice)) ? Number(entryPrice) : null,
                            entryTs: entryTs,
                        });

                        // If position is closed/liquidated, also emit a CLOSE row using closedTs
                        const statusRaw = (p.status ?? '').toString().toUpperCase();
                        if (statusRaw === 'CLOSED' || statusRaw === 'LIQUIDATED' || statusRaw === 'LIQUIDATE') {
                            const closedRaw = p.closedTs ?? p.closed_ts ?? p.closedAt ?? p.closedat ?? null;
                            const closedTs = closedRaw ? (Number(closedRaw) > 1e10 ? Math.floor(Number(closedRaw) / 1000) : Math.floor(Number(closedRaw))) : Math.floor(Date.now() / 1000);
                            const lastMark = (p.lastMarkUsd ?? p.last_mark_usd ?? p.lastMark ?? null);
                            out.push({
                                id: `${uid}-${mint}-${posId}-close`,
                                uid,
                                vaultId: mint,
                                vaultName: vaultName ?? null,
                                posId,
                                status: statusRaw === 'LIQUIDATED' ? 'LIQUIDATED' : 'CLOSED',
                                side: (p.side ?? p.position ?? p.direction ?? '').toString(),
                                collateralSol: Number.isFinite(collateral) ? collateral : null,
                                borrowedSol: Number.isFinite(borrowed) ? borrowed : null,
                                totalSol: Number.isFinite(total) ? total : null,
                                sizeToken: Number.isFinite(Number(sizeToken)) ? Number(sizeToken) : null,
                                entryPriceUsd: Number.isFinite(Number(lastMark)) ? Number(lastMark) : null,
                                entryTs: closedTs,
                            });
                        }
                    }
                }
            }

            // sort by timestamp descending so newest items appear at the top
            out.sort((a, b) => (b.entryTs || 0) - (a.entryTs || 0));
            setItems(out.slice(0, 200));
            setLoading(false);
        };

        onValue(refPos, handle, (err) => { console.warn('LiveTrades positions read failed', err); setLoading(false); });

        return () => {
            try { off(refPos); } catch { }
        };
    }, []);

    const rowsRef = useRef<HTMLDivElement | null>(null);

    // track previous IDs to detect newly-added rows and animate them
    const prevIdsRef = useRef<Set<string>>(new Set());
    const [enteringIds, setEnteringIds] = useState<Set<string>>(new Set());

    // mark newly added items as entering so they can animate in
    useEffect(() => {
        const prev = prevIdsRef.current;
        const curIds = items.map(i => i.id);
        const newIds = curIds.filter(id => !prev.has(id));
        if (newIds.length > 0) {
            const s = new Set(newIds);
            setEnteringIds(s);
            const t = setTimeout(() => setEnteringIds(new Set()), 350);
            prevIdsRef.current = new Set(curIds);
            return () => clearTimeout(t);
        }
        prevIdsRef.current = new Set(curIds);
    }, [items]);

    // Auto-scroll to show latest trade (newest items are at the top)
    useEffect(() => {
        const el = rowsRef.current;
        if (!el) return;
        try {
            el.scrollTo({ top: 0, behavior: 'smooth' });
        } catch {
            el.scrollTop = 0;
        }
    }, [items]);

    return (
        <aside className="hidden lg:block w-80">
            <div className="flex flex-col gap-3 sticky top-6">
                <div className="rounded-2xl border border-border/60 bg-panel/60 h-56 flex flex-col">
                    <div className="flex items-center justify-between px-3 py-2 mb-3">
                        <h3 className="text-sm font-semibold">Live Trades</h3>
                    </div>

                    <div className="flex-1 overflow-hidden">
                        <div ref={rowsRef} className="h-full overflow-y-auto hide-scrollbar px-1 py-1 space-y-1">
                            {items.length === 0 ? (
                                <div className="text-sm text-muted-foreground">No recent positions.</div>
                            ) : (
                                items.map((it) => {
                                    // map status+side to label
                                    const status = (it.status || '').toString().toUpperCase();
                                    const side = (it.side || '').toString().toUpperCase();
                                    let label = '';
                                    if (status === 'OPEN') label = `OPEN ${side || ''}`.trim();
                                    else if (status === 'CLOSED') label = `CLOSE ${side || ''}`.trim();
                                    else if (status === 'LIQUIDATED' || status === 'LIQUIDATE') label = `LIQUIDATE ${side || ''}`.trim();
                                    else label = `${status || ''} ${side || ''}`.trim();

                                    const collateral = it.collateralSol ?? it.totalSol ?? null;
                                    const borrow = it.borrowedSol ?? null;
                                    const leverage = (collateral && borrow != null && collateral > 0) ? ((collateral + (borrow || 0)) / collateral) : (null);
                                    const size = it.sizeToken ?? null;

                                    const vaultDisplay = it.vaultName ? `${it.vaultName}/${(it.vaultId || '').slice(0, 6)}` : (it.vaultId ?? '');

                                    const bagClass = String(it.side).toLowerCase() === 'long'
                                        ? 'bg-emerald-500/10'
                                        : (String(it.side).toLowerCase() === 'short' ? 'bg-rose-500/10' : '');
                                    const isEntering = enteringIds.has(it.id);
                                    return (
                                        <div key={it.id} className={`w-full p-2 hover:bg-muted/5 ${bagClass} transform transition-all duration-300 ${isEntering ? 'opacity-0 -translate-y-1' : 'opacity-100 translate-y-0'}`}>
                                            <div className="flex items-center gap-2">
                                                <div className={`text-xs font-mono whitespace-nowrap flex-shrink-0 ${String(it.side).toLowerCase() === 'long' ? 'text-emerald-400' : 'text-rose-400'}`}>
                                                    {label}
                                                </div>
                                                <div className="text-[10px] text-muted-foreground font-mono truncate" style={{ display: 'flex', gap: '0.6rem', alignItems: 'center' }} title={vaultDisplay}>
                                                    {collateral != null ? (<span>{formatSol(collateral)} SOL</span>) : null}
                                                    {leverage != null ? (<span>{Number(leverage).toFixed(Number(leverage) % 1 === 0 ? 0 : 1)}x</span>) : null}
                                                    {size != null ? (<span>{formatSize(size)}</span>) : null}
                                                </div>
                                            </div>

                                            <div className="flex items-center justify-between mt-1 text-[10px] text-muted-foreground">
                                                <div className="flex items-center gap-2 truncate">
                                                    {it.entryPriceUsd != null ? (<span className="font-mono">${Number(it.entryPriceUsd).toFixed(4)}</span>) : null}
                                                    {vaultDisplay ? (<span className="font-medium truncate">{vaultDisplay}</span>) : null}
                                                </div>
                                                <div className="flex-shrink-0 ml-2">{it.entryTs ? formatRelativeTime(it.entryTs) : ''}</div>
                                            </div>
                                        </div>
                                    );
                                })
                            )}
                        </div>
                    </div>
                </div>

                <TrenchesLivePanel />
            </div>
        </aside>
    );
}
