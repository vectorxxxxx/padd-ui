"use client";

import { useImageColors } from '@/hooks/useImageColors';
import { useInView } from '@/hooks/useInView';
import { useNewTokensSSE } from '@/hooks/useNewTokensSSE';
import makeCardStyle from '@/lib/ui/gradient';
import { useRouter } from 'next/navigation';

function getImageSrc(u?: string | null) {
    if (!u) return '';
    if (u.startsWith('data:') || u.startsWith('/')) return u;
    if (u.startsWith('//')) return `https:${u}`;
    return u;
}

function formatCompactUSD(n?: number | null) {
    if (n === null || n === undefined) return '—';
    try {
        const s = new Intl.NumberFormat('en-US', {
            style: 'currency',
            currency: 'USD',
            notation: 'compact',
            maximumFractionDigits: 1,
        }).format(n);
        return s.replace(/K/g, 'k').replace(/M/g, 'm').replace(/B/g, 'b');
    } catch {
        return String(n);
    }
}

function getMcColorClass(n?: number | null) {
    const v = typeof n === 'number' ? n : Number(n || 0);
    if (v > 1000000) return 'text-[#b400ff]'; // neon purple
    if (v > 150000) return 'text-blue-400';
    if (v > 50000) return 'text-emerald-400';
    return 'text-yellow-400';
}

export default function TrenchesLivePanel() {
    const { tokens = [], isLoading } = useNewTokensSSE(true, 'completed');
    const router = useRouter();

    // filter same as MarketsPage: mc >= 30000
    const displayed = (tokens || []).filter((t: any) => {
        const mc = Number((t as any).market_cap ?? (t as any).marketCap ?? (t as any).mc ?? (t as any).mcp ?? (t as any).usd_market_cap ?? 0);
        return !Number.isNaN(mc) && mc >= 30000;
    }).slice(0, 9);

    return (
        <div className="rounded-2xl border border-border/60 bg-panel/60 sticky top-6 h-72 flex flex-col">
            <div className="flex items-center justify-between px-3 py-2 mb-2">
                <h3 className="text-sm font-semibold">Trenches Live</h3>
            </div>

            <div className="flex-1 overflow-auto hide-scrollbar px-2 py-1">
                {isLoading ? (
                    <div className="text-sm text-muted-foreground">Loading tokens...</div>
                ) : displayed.length === 0 ? (
                    <div className="text-sm text-muted-foreground">No live tokens.</div>
                ) : (
                    <div className="grid grid-cols-1 gap-2">
                        {displayed.map((t: any, idx: number) => (
                            <TokenRow key={t.address ?? idx} t={t} idx={idx} />
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}

function TokenRow({ t, idx }: { t: any; idx: number }) {
    const router = useRouter();
    const { ref, inView } = useInView<HTMLDivElement>();
    const imgUrl = getImageSrc(t.logo);
    const { colors } = useImageColors(inView ? imgUrl : null);
    const style = makeCardStyle(colors, { primaryAlpha: 0.12, secondaryAlpha: 0.04, borderAlpha: 0.14 });
    const mc = Number((t as any).usd_market_cap ?? (t as any).market_cap ?? (t as any).mc ?? 0);

    return (
        <div
            ref={ref}
            role="button"
            tabIndex={0}
            onClick={() => {
                if (!t.address) return;
                // include accent colors in the query if available so the token page can reuse the gradient
                try {
                    const qp: string[] = [];
                    if (colors && colors.primary) qp.push(`accentPrimary=${encodeURIComponent(colors.primary)}`);
                    if (colors && colors.secondary) qp.push(`accentSecondary=${encodeURIComponent(colors.secondary)}`);
                    const q = qp.length ? `?${qp.join('&')}` : '';
                    router.push(`/token/${encodeURIComponent(t.address)}${q}`);
                } catch {
                    router.push(`/token/${encodeURIComponent(t.address)}`);
                }
            }}
            onKeyDown={(e) => {
                if (e.key === 'Enter') {
                    if (!t.address) return;
                    try {
                        const qp: string[] = [];
                        if (colors && colors.primary) qp.push(`accentPrimary=${encodeURIComponent(colors.primary)}`);
                        if (colors && colors.secondary) qp.push(`accentSecondary=${encodeURIComponent(colors.secondary)}`);
                        const q = qp.length ? `?${qp.join('&')}` : '';
                        router.push(`/token/${encodeURIComponent(t.address)}${q}`);
                    } catch {
                        router.push(`/token/${encodeURIComponent(t.address)}`);
                    }
                }
            }}
            className="flex items-center justify-between gap-3 p-2 rounded-md hover:bg-muted/5 cursor-pointer"
            style={style}
        >
            <div className="flex items-center gap-3 min-w-0">
                <img src={getImageSrc(t.logo)} alt={t.symbol} className="h-8 w-8 rounded object-cover" />
                <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium truncate">{t.name || t.symbol}</div>
                    <div className="text-xs text-muted-foreground truncate">{t.symbol || ''}</div>
                </div>
            </div>

            <div className={`flex-shrink-0 ml-3 text-sm font-medium ${getMcColorClass(mc)}`}>{formatCompactUSD(mc)}</div>
        </div>
    );
}
