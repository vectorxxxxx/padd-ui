"use client";

import { Flame } from 'lucide-react';
import { useEffect, useState } from 'react';

export default function TickerLine() {
    const [topTokens, setTopTokens] = useState<any[] | null>(null);

    useEffect(() => {
        let mounted = true;
        async function fetchTop() {
            try {
                const configuredBase = (process.env.NEXT_PUBLIC_API_URL || '').replace(/\/$/, '');
                const endpoints = [];
                // prefer configured base if present
                if (configuredBase) endpoints.push(`${configuredBase}/api/jupiter/top-trending`);
                // same-origin
                endpoints.push('/api/jupiter/top-trending');
                // common local backend fallback used in dev
                endpoints.push('http://localhost:5000/api/jupiter/top-trending');

                let success = false;
                for (const url of endpoints) {
                    try {
                        const res = await fetch(url, { cache: 'no-store' });
                        if (!res.ok) {
                            // try next
                            continue;
                        }
                        const json = await res.json();
                        if (mounted && json && Array.isArray(json.tokens)) {
                            setTopTokens(json.tokens.slice(0, 8));
                        }
                        success = true;
                        break;
                    } catch (err) {
                        // network error — try next endpoint
                        continue;
                    }
                }

                if (!success) {
                    // leave topTokens null — UI shows Loading... or empty state
                }
            } catch (e) {
                // ignore unexpected errors
            }
        }
        void fetchTop();
        return () => { mounted = false; };
    }, []);

    return (
        <div className="fixed top-0 left-0 right-0 z-50 h-12 bg-green-600 text-white">
            <div className="h-full px-4 lg:px-8">
                <div className="mx-auto max-w-[1600px] w-full overflow-x-hidden h-full flex items-center">
                    <div className="flex items-center gap-6 whitespace-nowrap">
                        {/* Jupiter top trending block */}
                        <div className="flex items-center gap-4">
                            <div className="text-xs uppercase tracking-wider font-semibold mr-2 text-white flex items-center gap-1">
                                <Flame size={14} />
                                <span>Jupiter Top trending</span>
                            </div>
                            {topTokens && topTokens.length > 0 ? (
                                <div className="ticker-wrap w-full">
                                    <div className="ticker-track">
                                        {topTokens.map((t: any, i: number) => (
                                            <TopTrendingItem key={t.id} token={t} idx={i} />
                                        ))}
                                        {/* duplicate for seamless loop */}
                                        {topTokens.map((t: any, i: number) => (
                                            <TopTrendingItem key={`dup-${t.id}-${i}`} token={t} idx={i} />
                                        ))}
                                    </div>
                                </div>
                            ) : (
                                <div className="text-sm text-white">Loading...</div>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

// helper: compact with whole-number rounding up (ceil)
function compactWhole(value: number | null | undefined) {
    const v = Number(value) || 0;
    if (!Number.isFinite(v) || v === 0) return '0';
    const abs = Math.abs(v);
    const sign = v < 0 ? '-' : '';
    if (abs >= 1e12) return `${sign}${Math.ceil(abs / 1e12)}T`;
    if (abs >= 1e9) return `${sign}${Math.ceil(abs / 1e9)}B`;
    if (abs >= 1e6) return `${sign}${Math.ceil(abs / 1e6)}M`;
    if (abs >= 1e3) return `${sign}${Math.ceil(abs / 1e3)}K`;
    return `${sign}${Math.ceil(abs)}`;
}

function TopTrendingItem({ token, idx }: { token: any; idx?: number }) {
    // volume: sum of recent buy/sell if available
    const vol = (token?.stats5m?.buyVolume || 0) + (token?.stats5m?.sellVolume || 0);
    const mcap = token?.mcap ?? token?.marketCap ?? token?.fdv ?? null;
    return (
        <div className={`flex items-center text-sm rounded-md px-2 py-1 text-white`}>
            <div className="font-mono uppercase tracking-wide text-sm font-bold" style={{ minWidth: 64 }}>{token.symbol}/SOL</div>
            <div className="flex items-center gap-2 text-sm ml-2">
                <div className="flex items-baseline gap-1">
                    <div className="text-sm uppercase text-white">MC</div>
                    <div className="font-medium">{compactWhole(mcap)}</div>
                </div>
                <div className="text-white">—</div>
                <div className="flex items-baseline gap-1">
                    <div className="text-sm uppercase text-white">LIQ</div>
                    <div className="font-medium">{compactWhole(vol)}</div>
                </div>
            </div>
        </div>
    );
}
