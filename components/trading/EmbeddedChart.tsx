"use client";


export interface EmbeddedChartProps {
    mint?: string;
    chain?: string; // e.g. 'sol'
    defaultInterval?: string; // e.g. "15"
    defaultTheme?: "light" | "dark";
    height?: number | string;
    width?: number | string;
    fullBleed?: boolean;
    bottomCropPx?: number;
}

const DEFAULT_HEIGHT = 360;

function pickMintFromLocation(): { chain?: string; mint?: string } {
    if (typeof window === "undefined") return { chain: undefined, mint: undefined };
    const url = window.location;
    const params = new URLSearchParams(url.search);
    const mint = params.get("mint") ?? params.get("token") ?? params.get("coin") ?? null;
    // Try path like /kline/<chain>/<mint>
    const parts = url.pathname.split("/").filter(Boolean);
    // If path contains 'kline' and next segments are chain + mint, pick them
    const kIdx = parts.indexOf("kline");
    if (kIdx >= 0 && parts.length > kIdx + 2) {
        const chain = parts[kIdx + 1];
        const candidate = parts[kIdx + 2];
        return { chain, mint: candidate };
    }
    // Fallback: last segment that looks like a mint (length >= 30)
    const last = parts[parts.length - 1];
    if (last && last.length >= 30) return { chain: parts[parts.length - 2] ?? undefined, mint: last };
    return { chain: undefined, mint };
}

export default function EmbeddedChart({
    mint: mintProp,
    chain: chainProp = "sol",
    defaultInterval = "1s",
    defaultTheme = "dark",
    height = DEFAULT_HEIGHT,
    width = '100%',
    fullBleed = false,
    bottomCropPx
}: EmbeddedChartProps) {
    // Resolve mint/chain from props or page location
    const picked = pickMintFromLocation();
    const resolvedMint = mintProp ?? picked.mint ?? undefined;
    const resolvedChain = chainProp ?? picked.chain ?? "sol";

    // Determine theme/interval from URL query if present
    let themeFromUrl: string | null = null;
    let intervalFromUrl: string | null = null;
    if (typeof window !== "undefined") {
        const p = new URLSearchParams(window.location.search);
        themeFromUrl = p.get("theme");
        intervalFromUrl = p.get("interval");
    }

    const theme = (themeFromUrl as "light" | "dark") || defaultTheme || "dark";
    const interval = intervalFromUrl || defaultInterval || "15";

    // Build proxy embed URL. In development the backend runs on port 5000 so
    // point the iframe directly at that origin. In production the server may
    // be served from the same origin so use a relative path.
    let iframeSrc: string | null = null;
    if (resolvedMint) {
        // Use the official GMGN embed URL directly (frontend embed)
        const base = `https://www.gmgn.cc/kline/${encodeURIComponent(resolvedChain)}/${encodeURIComponent(resolvedMint)}`;
        const qs = `?theme=${encodeURIComponent(theme)}&interval=${encodeURIComponent(interval)}`;
        iframeSrc = `${base}${qs}`;
    }

    if (!resolvedMint) {
        // eslint-disable-next-line no-console
        console.warn("EmbeddedChart: no mint detected — chart will show placeholder. Try passing `mint` prop or including mint in URL path/query.");
        return (
            <div className="rounded-lg border border-border/60 bg-panel/60 p-4 text-sm text-muted-foreground">
                <div>No chart available — token mint not found.</div>
                <div className="mt-2 text-xs">Pass `mint` prop to the component or include `?mint=&lt;mint&gt;` in the URL.</div>
            </div>
        );
    }

    const isLikelyMint = typeof resolvedMint === "string" && resolvedMint.length >= 30; // rough heuristic for base58 mint
    if (!isLikelyMint) {
        // eslint-disable-next-line no-console
        console.warn("EmbeddedChart: resolved identifier looks like a symbol, not a mint:", { resolvedMint, resolvedChain });
        return (
            <div className="rounded-lg border border-border/60 bg-panel/60 p-4 text-sm text-muted-foreground">
                <div className="font-medium">Chart identifier looks like a symbol, not a mint</div>
                <div className="mt-2">Resolved identifier: <code className="break-all">{resolvedMint}</code></div>
                <div className="mt-2 text-xs">GMGN expects a token mint address. Provide the mint via the `mint` prop or include a mint in the URL path/query (e.g. <code>?mint=HK...)</code>.</div>
                <div className="mt-3">
                    <a className="underline text-sm" href={`https://www.gmgn.cc/kline/${encodeURIComponent(resolvedChain)}/${encodeURIComponent(resolvedMint)}?theme=${encodeURIComponent(theme)}&interval=${encodeURIComponent(interval)}`} target="_blank" rel="noreferrer">Open GMGN page</a>
                </div>
            </div>
        );
    }

    // Log the iframe URL to help debugging in browser console
    // eslint-disable-next-line no-console
    console.debug("EmbeddedChart: rendering GMGN iframe:", iframeSrc);

    // Small bottom crop to hide GMGN footer/branding area when embedding inside
    // compact UIs (e.g. chat tiles). Adjust `BOTTOM_CROP_PX` to change amount.
    const BOTTOM_CROP_PX = typeof bottomCropPx === 'number' ? bottomCropPx : 36;
    const outerStyle: React.CSSProperties = { width: typeof width === 'number' ? `${width}px` : (width ?? '100%'), height, overflow: 'hidden', borderRadius: 8 };
    const innerIframeHeight = typeof height === 'number' ? height + BOTTOM_CROP_PX : `calc(${height} + ${BOTTOM_CROP_PX}px)`;
    // Keep the iframe top aligned; extra height extends below and is cropped
    const iframeStyle: React.CSSProperties = { width: '100%', height: innerIframeHeight, border: 0, background: theme === 'light' ? '#fff' : '#071029' };

    if (fullBleed) {
        return (
            <div style={outerStyle}>
                <iframe
                    title={`GMGN chart ${resolvedMint}`}
                    src={iframeSrc as string}
                    style={iframeStyle}
                    sandbox="allow-scripts allow-same-origin allow-popups allow-forms"
                />
            </div>
        );
    }

    return (
        <div className="rounded-lg border border-border/60 bg-panel/60 p-2">
            <div style={outerStyle}>
                <iframe
                    title={`GMGN chart ${resolvedMint}`}
                    src={iframeSrc as string}
                    style={iframeStyle}
                    sandbox="allow-scripts allow-same-origin allow-popups allow-forms"
                />
            </div>
        </div>
    );
}
