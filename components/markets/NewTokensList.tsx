"use client";
import { toast } from '@/hooks/use-toast';
import { useImageColors } from '@/hooks/useImageColors';
import { useInView } from '@/hooks/useInView';
import type { Density } from "@/lib/types";
import { makeCardStyle, strokeColors } from '@/lib/ui/gradient';
import { useRouter } from "next/navigation";
import { useState } from "react";

interface NewTokensListProps {
    tokens: any[];
    search?: string;
}

interface NewTokensListAllProps extends NewTokensListProps {
    density?: Density;
    title?: string;
    headerHeight?: number;
}

function truncateAddress(addr?: string) {
    if (!addr) return "";
    if (addr.length <= 8) return addr;
    return `${addr.slice(0, 3)}...${addr.slice(-4)}`;
}

function formatUSD(n?: number | null) {
    if (n === null || n === undefined) return "—";
    try {
        return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n);
    } catch {
        return String(n);
    }
}

function formatCompactUSD(n?: number | null) {
    if (n === null || n === undefined) return "—";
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

function formatCompactNumber(n?: number | null) {
    if (n === null || n === undefined) return "—";
    try {
        const maximumFractionDigits = Math.abs(n) < 1000 ? 2 : 1;
        const s = new Intl.NumberFormat("en-US", {
            notation: "compact",
            maximumFractionDigits,
        }).format(n);
        return s.replace(/k|m|b|t/gi, (m) => m.toUpperCase());
    } catch {
        return typeof n === "number" ? String(n) : "—";
    }
}

function isRemoteUrl(u?: string | null) {
    return typeof u === 'string' && (u.startsWith('http://') || u.startsWith('https://'));
}

function getImageSrc(u?: string | null) {
    if (!u) return '';
    if (u.startsWith('data:') || u.startsWith('/')) return u;
    if (u.startsWith('//')) return `https:${u}`;
    if (isRemoteUrl(u)) {
        try {
            const useProxy = (process && (process.env as any).NEXT_PUBLIC_USE_IMAGE_PROXY) === 'true';
            const urlLower = u.toLowerCase();
            const base = (process && (process.env as any).NEXT_PUBLIC_API_URL) ? (process.env as any).NEXT_PUBLIC_API_URL : '';
            const proxyPath = base ? `${base.replace(/\/$/, '')}/api/proxy-image?url=${encodeURIComponent(u)}` : `/api/proxy-image?url=${encodeURIComponent(u)}`;
            // Always proxy GIFs to avoid CORS/animation issues; otherwise proxy only when enabled
            if (useProxy || urlLower.endsWith('.gif')) return proxyPath;
        } catch {
            // ignore
        }
        return u;
    }
    return u;
}

const AVATAR_FALLBACK = 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><rect width="100%" height="100%" fill="%23e5e7eb"/><text x="50%" y="50%" font-size="18" text-anchor="middle" fill="%23999" dy=".35em">?</text></svg>';

function getMcColorClass(n?: number | null) {
    const v = typeof n === 'number' ? n : Number(n || 0);
    if (v > 1000000) return 'text-[#b400ff]'; // neon purple
    if (v > 150000) return 'text-blue-400';
    if (v > 50000) return 'text-emerald-400';
    return 'text-yellow-400';
}

function getLaunchpadBadge(launchpad?: string, platform?: string) {
    const key = ((launchpad || '') + ' ' + (platform || '')).toLowerCase();
    if (key.includes('pump')) return '/pumplogo.png';
    if (key.includes('ray')) return '/raylogo.png';
    if (key.includes('bonk')) return '/bonklogo.png';
    // add more mappings as needed
    return null;
}

function formatAge(createdTimestamp?: number) {
    if (!createdTimestamp) return '';
    // detect seconds vs ms
    const ts = createdTimestamp > 1e12 ? Math.floor(createdTimestamp / 1000) : createdTimestamp;
    const now = Math.floor(Date.now() / 1000);
    const diff = Math.max(0, now - ts);
    const mins = Math.floor(diff / 60);
    if (mins < 1) return 'moments';
    if (mins < 60) return `${mins}m`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h`;
    const days = Math.floor(hours / 24);
    if (days < 30) return `${days}d`;
    const months = Math.floor(days / 30);
    if (months < 12) return `${months}mo`;
    return `${Math.floor(months / 12)}y`;
}

function BuySellBar({ buys = 0, sells = 0, small = false, size = 'small' }: { buys?: number; sells?: number; small?: boolean; size?: 'normal' | 'small' | 'tiny' }) {
    const total = Math.max(1, (buys || 0) + (sells || 0));
    const buyPct = Math.round(((buys || 0) / total) * 100);
    const sellPct = 100 - buyPct;

    // backward-compatible: if size not provided, derive from small
    const resolvedSize = size || (small ? 'small' : 'normal');
    let barWidthClass = 'w-28';
    let barHeightClass = 'h-3';
    if (resolvedSize === 'small') {
        barWidthClass = 'w-20';
        barHeightClass = 'h-2';
    } else if (resolvedSize === 'tiny') {
        barWidthClass = 'w-10';
        barHeightClass = 'h-1';
    }

    return (
        <div className="flex items-center gap-2">
            <div className={`${barWidthClass} ${barHeightClass} flex items-center rounded-md overflow-hidden bg-border/20`}>
                <div style={{ width: `${buyPct}%` }} className="h-full bg-emerald-500" />
                <div style={{ width: `${sellPct}%` }} className="h-full bg-rose-500" />
            </div>
        </div>
    );
}

// Compact card component — owns its hooks
function TokenCardCompact({ t, idx, router, copied, setCopied, suppressBonding }: any) {
    const { ref, inView } = useInView<HTMLDivElement>();
    const imgUrl = getImageSrc(t.logo);
    const { colors } = useImageColors(inView ? imgUrl : null);
    const style = makeCardStyle(colors);
    const { strokeMain, strokeBg } = strokeColors(colors);
    const mcVal = Number(t.usd_market_cap ?? t.market_cap ?? t.mc ?? 0);

    return (
        <div
            ref={ref}
            key={t.address ?? idx}
            role="button"
            tabIndex={0}
            onClick={() => { if (!t.address) return; router.push(`/token/${encodeURIComponent(t.address)}`); }}
            onKeyDown={(e) => { if (e.key === 'Enter') { if (t.address) router.push(`/token/${encodeURIComponent(t.address)}`); } }}
            className="token-row relative overflow-hidden rounded-lg border border-border bg-panel px-4 py-5 flex items-start gap-6 shadow-sm hover:shadow-md transition-shadow duration-150 cursor-pointer"
            style={style}
        >
            <div className="flex-shrink-0 relative">
                {(() => {
                    // normalize progress: accept 0..1 or 0..100 or absolute count relative to total_supply
                    const raw = Number(t.progress ?? 0);
                    let progress = 0;
                    if (raw <= 1) progress = raw;
                    else if (raw <= 100) progress = raw / 100;
                    else if (typeof t.total_supply === 'number' && t.total_supply > 0) progress = raw / t.total_supply;
                    progress = Math.min(1, Math.max(0, progress));

                    const size = 128; // matches Tailwind w-32/h-32 (8rem = 128px)
                    const avatarSizeClass = "w-32 h-32";
                    const stroke = 6;
                    const r = (size / 2) - (stroke / 2);
                    const circumference = 2 * Math.PI * r;

                    return (
                        <>
                            {t.logo ? (
                                <img
                                    src={getImageSrc(t.logo)}
                                    alt={t.name || t.symbol}
                                    className={`${avatarSizeClass} rounded-none object-cover`}
                                    loading="lazy"
                                    onError={(e) => {
                                        const img = e.currentTarget as HTMLImageElement;
                                        img.onerror = null;
                                        img.src = AVATAR_FALLBACK;
                                    }}
                                />
                            ) : (
                                <div className={`${avatarSizeClass} rounded-none bg-border/40`} />
                            )}

                            {/* progress ring overlay: absolute, fills avatar box */}
                            <svg
                                viewBox={`0 0 ${size} ${size}`}
                                className="absolute inset-0 w-full h-full"
                                style={{ overflow: 'visible', pointerEvents: 'none' }}
                                aria-hidden
                            >
                                {
                                    (() => {
                                        const outer = size + stroke * 2; // extend by stroke on each side
                                        const x = -stroke;
                                        const y = -stroke;
                                        const perimeter = 4 * outer; // perimeter of the outer rect
                                        if (suppressBonding) {
                                            // show a solid, more visible border (no bonding curve)
                                            const corner = Math.max(6, stroke);
                                            return (
                                                <rect
                                                    x={x}
                                                    y={y}
                                                    width={outer}
                                                    height={outer}
                                                    rx={corner}
                                                    ry={corner}
                                                    stroke={strokeMain}
                                                    strokeWidth={stroke}
                                                    fill="none"
                                                    transform={`rotate(180 ${size / 2} ${size / 2})`}
                                                />
                                            );
                                        }

                                        const corner = Math.max(6, stroke);
                                        return (
                                            <>
                                                <rect
                                                    x={x}
                                                    y={y}
                                                    width={outer}
                                                    height={outer}
                                                    rx={corner}
                                                    ry={corner}
                                                    stroke={strokeBg}
                                                    strokeWidth={stroke}
                                                    fill="none"
                                                    transform={`rotate(180 ${size / 2} ${size / 2})`}
                                                />
                                                <rect
                                                    x={x}
                                                    y={y}
                                                    width={outer}
                                                    height={outer}
                                                    rx={corner}
                                                    ry={corner}
                                                    stroke={strokeMain}
                                                    strokeWidth={stroke}
                                                    fill="none"
                                                    strokeDasharray={perimeter}
                                                    strokeDashoffset={perimeter * (1 - progress)}
                                                    style={{ transition: 'stroke-dashoffset 800ms ease' }}
                                                    transform={`rotate(180 ${size / 2} ${size / 2})`}
                                                />
                                            </>
                                        );
                                    })()
                                }
                            </svg>
                            {/* badge removed from avatar; rendered in card body before buy/sell */}
                        </>
                    );
                })()}
            </div>

            <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                        <div className="font-semibold text-base truncate" title={t.name || t.symbol || 'Unknown'}>{t.name || t.symbol || 'Unknown'}</div>
                        <div className="text-sm font-bold text-gray-400" title={t.symbol ?? ''}>{t.symbol ?? ''}</div>
                        <div className="text-xs text-muted-foreground mt-1">{formatAge(t.created_timestamp)}</div>
                        <div className="text-xs text-muted-foreground mt-1">
                            <button
                                className="inline-flex items-center gap-1 p-0 rounded-md text-muted-foreground hover:bg-muted/5"
                                onClick={async (e) => {
                                    e.stopPropagation();
                                    try {
                                        await navigator.clipboard.writeText(t.address || "");
                                        setCopied(t.address);
                                        toast({ title: "Token CA copied", duration: 3000 });
                                        setTimeout(() => setCopied(null), 2000);
                                    } catch {
                                        // ignore
                                    }
                                }}
                                aria-label={`Copy address ${t.address ?? ''} to clipboard`}
                                title="Copy address"
                            >
                                <span className="select-none">{truncateAddress(t.address)}</span>
                                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-3 h-3" aria-hidden>
                                    <path d="M16 1H8a2 2 0 00-2 2v1H5a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-1h1a2 2 0 002-2V7a2 2 0 00-2-2h-1V3a2 2 0 00-2-2zM8 3h8v2H8V3zm10 14H6V7h12v10z" />
                                </svg>
                            </button>

                        </div>
                    </div>

                    <div className="flex flex-col items-center space-y-1 text-center">
                        <div className="text-sm font-medium">
                            <span className="text-xs text-muted-foreground mr-1">MC:</span>
                            <span className={`${getMcColorClass(mcVal)}`}>{formatCompactUSD(mcVal)}</span>
                        </div>
                        <div className="text-sm font-medium">
                            <span className="text-xs text-muted-foreground mr-1">LIQ:</span>
                            <span>{formatCompactNumber(t.liquidity)}</span>
                        </div>
                    </div>
                </div>

                <div className="mt-3 flex items-center justify-between">
                    <div className="flex-1">
                        {(() => {
                            const buys = Math.round((t.buys_1h ?? t.buys_24h ?? 0) || 0);
                            const sells = Math.round((t.sells_1h ?? t.sells_24h ?? 0) || 0);
                            const badge = getLaunchpadBadge(t.launchpad, t.launchpad_platform);
                            return (
                                <div className="flex items-center">
                                    {badge ? (
                                        <div className="mr-3 flex items-center">
                                            <a href={`https://pump.fun/${encodeURIComponent(t.address ?? '')}`} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()} className="inline-block">
                                                <img src={badge} alt={t.launchpad || ''} className="w-5 h-4 object-contain transition-transform duration-150 transform hover:scale-110" />
                                            </a>
                                        </div>
                                    ) : null}
                                    <BuySellBar buys={buys} sells={sells} size="tiny" />
                                    <div className="text-[10px] leading-none font-medium ml-2">{buys.toLocaleString()} / {sells.toLocaleString()}</div>
                                </div>
                            );
                        })()}
                    </div>
                </div>
            </div>
        </div>
    );
}

// Row component for comfort/list view — also uses hooks
function TokenRow({ t, idx, router, copied, setCopied, suppressBonding }: any) {
    const { ref, inView } = useInView<HTMLDivElement>();
    const imgUrl = getImageSrc(t.logo);
    const { colors } = useImageColors(inView ? imgUrl : null);
    // slightly stronger opacity for list rows and subtle border tint
    const style = makeCardStyle(colors, { primaryAlpha: 0.12, secondaryAlpha: 0.04, borderAlpha: 0.18 });
    const { strokeMain, strokeBg } = strokeColors(colors);
    const badge = getLaunchpadBadge(t.launchpad, t.launchpad_platform);

    return (
        <div
            ref={ref}
            key={t.address ?? idx}
            role="button"
            tabIndex={0}
            onClick={() => { if (!t.address) return; router.push(`/token/${encodeURIComponent(t.address)}`); }}
            onKeyDown={(e) => { if (e.key === 'Enter') { if (t.address) router.push(`/token/${encodeURIComponent(t.address)}`); } }}
            className="token-row relative overflow-hidden grid grid-cols-[80px_1fr_160px_120px_120px_160px] items-center gap-6 px-4 py-5 border-b last:border-b-0 border-border/10 cursor-pointer transition-shadow duration-150 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-ring"
            style={style}
        >
            <div className="relative flex-shrink-0">
                {(() => {
                    // normalize progress
                    const raw = Number(t.progress ?? 0);
                    let progress = 0;
                    if (raw <= 1) progress = raw;
                    else if (raw <= 100) progress = raw / 100;
                    else if (typeof t.total_supply === 'number' && t.total_supply > 0) progress = raw / t.total_supply;
                    progress = Math.min(1, Math.max(0, progress));

                    const size = 80; // matches Tailwind w-20/h-20 => 5rem = 80px
                    const avatarSizeClass = "w-20 h-20";
                    const stroke = 5;
                    const r = (size / 2) - (stroke / 2);
                    const circumference = 2 * Math.PI * r;

                    return (
                        <>
                            {t.logo ? (
                                <img
                                    src={getImageSrc(t.logo)}
                                    alt={t.name || t.symbol}
                                    className={`${avatarSizeClass} rounded-none object-cover`}
                                    loading="lazy"
                                    onError={(e) => {
                                        const img = e.currentTarget as HTMLImageElement;
                                        img.onerror = null;
                                        img.src = AVATAR_FALLBACK;
                                    }}
                                />
                            ) : (
                                <div className={`${avatarSizeClass} rounded-none bg-border/40`} />
                            )}

                            <svg
                                viewBox={`0 0 ${size} ${size}`}
                                className="absolute inset-0 w-full h-full"
                                style={{ overflow: 'visible', pointerEvents: 'none' }}
                                aria-hidden
                            >
                                {
                                    (() => {
                                        const outer = size + stroke * 2;
                                        const x = -stroke;
                                        const y = -stroke;
                                        const perimeter = 4 * outer;
                                        if (suppressBonding) {
                                            const corner = Math.max(6, stroke);
                                            return (
                                                <rect
                                                    x={x}
                                                    y={y}
                                                    width={outer}
                                                    height={outer}
                                                    rx={corner}
                                                    ry={corner}
                                                    stroke={strokeMain}
                                                    strokeWidth={stroke}
                                                    fill="none"
                                                    transform={`rotate(180 ${size / 2} ${size / 2})`}
                                                />
                                            );
                                        }

                                        const corner = Math.max(6, stroke);
                                        return (
                                            <>
                                                <rect
                                                    x={x}
                                                    y={y}
                                                    width={outer}
                                                    height={outer}
                                                    rx={corner}
                                                    ry={corner}
                                                    stroke={strokeBg}
                                                    strokeWidth={stroke}
                                                    fill="none"
                                                    transform={`rotate(180 ${size / 2} ${size / 2})`}
                                                />
                                                <rect
                                                    x={x}
                                                    y={y}
                                                    width={outer}
                                                    height={outer}
                                                    rx={corner}
                                                    ry={corner}
                                                    stroke={strokeMain}
                                                    strokeWidth={stroke}
                                                    fill="none"
                                                    strokeDasharray={perimeter}
                                                    strokeDashoffset={perimeter * (1 - progress)}
                                                    style={{ transition: 'stroke-dashoffset 800ms ease' }}
                                                    transform={`rotate(180 ${size / 2} ${size / 2})`}
                                                />
                                            </>
                                        );
                                    })()
                                }
                            </svg>
                        </>
                    );
                })()}
            </div>

            <div className="min-w-0">
                <div className="text-lg font-semibold truncate" title={t.name || t.symbol || 'Unknown'}>{t.name || t.symbol || 'Unknown'}</div>
                <div className="text-sm font-bold text-gray-400" title={t.symbol ? t.symbol : ''}>{t.symbol ? t.symbol : ''}</div>
                <div className="text-xs text-muted-foreground">{formatAge(t.created_timestamp)}</div>
            </div>

            <div className="flex items-center gap-2">
                {badge ? (
                    <a href={`https://pump.fun/${encodeURIComponent(t.address ?? '')}`} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()} className="inline-block mr-2">
                        <img src={badge} alt={t.launchpad || ''} className="w-4 h-4 object-contain transition-transform duration-150 transform hover:scale-110" />
                    </a>
                ) : null}
                <button
                    className="text-xs inline-flex items-center gap-1 px-2 py-1 rounded-md border border-border/40 text-muted-foreground hover:bg-muted/5"
                    onClick={async (e) => {
                        e.stopPropagation();
                        try {
                            await navigator.clipboard.writeText(t.address || "");
                            setCopied(t.address);
                            toast({ title: "Token CA copied", duration: 3000 });
                            setTimeout(() => setCopied(null), 2000);
                        } catch {
                            // ignore
                        }
                    }}
                    aria-label={`Copy address ${t.address ?? ''} to clipboard`}
                    title="Copy address to clipboard"
                >
                    <span className="text-xs text-muted-foreground">{truncateAddress(t.address)}</span>
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-3 h-3" aria-hidden>
                        <path d="M16 1H8a2 2 0 00-2 2v1H5a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-1h1a2 2 0 002-2V7a2 2 0 00-2-2h-1V3a2 2 0 00-2-2zM8 3h8v2H8V3zm10 14H6V7h12v10z" />
                    </svg>
                    <span className="sr-only">Copy address</span>
                </button>

            </div>

            <div className="text-center">
                <div className={`${getMcColorClass(Number(t.usd_market_cap ?? t.market_cap ?? t.mc ?? 0))} text-sm font-medium`}>{formatCompactUSD(t.usd_market_cap ?? t.market_cap)}</div>
            </div>

            <div className="text-center">
                <div className="text-sm font-medium">{formatCompactNumber(t.liquidity)}</div>
            </div>

            <div className="flex justify-end">
                <div className="flex justify-end items-center gap-3">
                    {(() => {
                        const buys = Math.round((t.buys_1h ?? t.buys_24h ?? 0) || 0);
                        const sells = Math.round((t.sells_1h ?? t.sells_24h ?? 0) || 0);
                        return (
                            <>
                                <BuySellBar buys={buys} sells={sells} small />
                                <div className="text-sm font-medium ml-2">{buys.toLocaleString()} / {sells.toLocaleString()}</div>
                            </>
                        );
                    })()}
                </div>
            </div>
        </div>
    );
}

export function NewTokensList({ tokens, search = "", density = 'comfortable', title = 'New creations', headerHeight = 0 }: NewTokensListAllProps) {
    const [copied, setCopied] = useState<string | null>(null);
    const router = useRouter();

    const filtered = (tokens || []).filter((t) => {
        const q = search.trim().toLowerCase();
        if (!q) return true;
        return (
            (t.name && t.name.toLowerCase().includes(q)) ||
            (t.symbol && t.symbol.toLowerCase().includes(q)) ||
            (t.address && t.address.toLowerCase().includes(q))
        );
    });

    return (
        <div
            className={`rounded-2xl ${density === 'compact' ? '' : 'border border-border/60'} bg-panel/60 flex flex-col`}
            style={{ height: `calc(100vh - 64px - ${headerHeight}px)` }}
        >

            {/* header removed as requested */}

            <div className="flex-1 overflow-y-auto hide-scrollbar">
                <div className="w-full">
                    <div className="w-full">
                        {density !== 'compact' && (
                            <div className="grid grid-cols-[80px_1fr_160px_120px_120px_160px] gap-6 border-b border-border/60 px-4 py-2 text-xs uppercase tracking-[0.3em] text-muted-foreground items-center sticky top-0 z-10 bg-panel">
                                <div />
                                <div className="text-left">Name</div>
                                <div className="text-center">Address</div>
                                <div className="text-center">MC</div>
                                <div className="text-center">LIQ</div>
                                <div className="text-center">1hr BUY/SELL</div>
                            </div>
                        )}

                        <div className="px-0 py-2">
                            {density === 'compact' ? (
                                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                                    {filtered.map((t, idx) => (
                                        <TokenCardCompact key={t.address ?? idx} t={t} idx={idx} router={router} copied={copied} setCopied={setCopied} suppressBonding={title?.toLowerCase?.().includes('live')} />
                                    ))}

                                    {filtered.length === 0 && <div className="p-4 text-sm text-muted-foreground">No new creations found.</div>}
                                </div>
                            ) : (
                                <>
                                    {filtered.map((t, idx) => (
                                        <TokenRow key={t.address ?? idx} t={t} idx={idx} router={router} copied={copied} setCopied={setCopied} suppressBonding={title?.toLowerCase?.().includes('live')} />
                                    ))}
                                </>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
