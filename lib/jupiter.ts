// Minimal helper to call Jupiter Lite API and format results
export const DEFAULT_TAKER = 'vBXNsd5SRtTPpW7GWv3wREA6Ztm2jCWp5eqqTsVhyG5';

const MIN_INTERVAL_MS = 15000; // throttle between requests
let lastJupRequestAt = 0;
let backoffUntil = 0;
let lastCached: { key: string; res: any } | null = null;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function fetchJupiterQuote({ inMint, outMint, amount, taker = DEFAULT_TAKER }: { inMint: string; outMint: string; amount: string | number; taker?: string }) {
    if (!inMint || !outMint || amount == null) return null;
    const a = String(amount);
    const base = (() => {
        const envBase = typeof window !== 'undefined'
            ? (window as any).__NEXT_DATA__?.env?.NEXT_PUBLIC_API_URL
            : (process && (process.env as any)?.NEXT_PUBLIC_API_URL);
        if (envBase) return String(envBase).replace(/\/$/, '');
        if (typeof window !== 'undefined' && window.location?.origin) return window.location.origin;
        return '';
    })();
    const apiUrl = new URL('/api/jupiter/quote', base || 'http://localhost');
    apiUrl.searchParams.set('inputMint', inMint);
    apiUrl.searchParams.set('outputMint', outMint);
    apiUrl.searchParams.set('amount', a);
    apiUrl.searchParams.set('taker', taker);
    try {
        if (typeof window !== 'undefined') {
            console.log('fetchJupiterQuote: calling server endpoint', apiUrl.toString());
        }
        const now = Date.now();
        const earliest = Math.max(backoffUntil, lastJupRequestAt + MIN_INTERVAL_MS);
        const key = `${inMint}:${outMint}:${a}`;
        if (now < backoffUntil) {
            // If we're in backoff, return last cached response if it matches params
            if (lastCached && lastCached.key === key) return lastCached.res;
            return { outAmount: null, raw: 'rate-limit-backoff', status: 429, ok: false };
        }
        if (now < earliest) {
            await sleep(earliest - now);
        }
        const res = await fetch(apiUrl.toString());
        lastJupRequestAt = Date.now();
        const text = await res.text();
        const json = (() => {
            try { return JSON.parse(text); } catch { return null; }
        })();
        const outAmount = json?.outAmount ?? json?.out_amount ?? null;
        if (res.status === 429) {
            backoffUntil = Date.now() + 20000; // back off 20s on rate limit
        } else {
            backoffUntil = 0;
        }
        const payload = { outAmount: outAmount != null ? String(outAmount) : null, raw: json ?? text, status: res.status, ok: res.ok };
        lastCached = res.ok ? { key, res: payload } : lastCached;
        return payload;
    } catch (err) {
        return null;
    }
}

// Small mapping for common token decimals. Add more as needed.
const DECIMALS_MAP: Record<string, number> = {
    'So11111111111111111111111111111111111111112': 9, // SOL
    'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v': 6, // USDC
    'Es9vMFrzaCERmJfrg7Xwq2c4f7XW9v3rG6hXb8b1k8': 6  // USDT
};

export function getDecimalsForMint(mint?: string) {
    if (!mint) return 9;
    return DECIMALS_MAP[mint] ?? 9;
}

export function formatFromSmallest(smallest: string | number | null | undefined, decimals = 6) {
    if (smallest == null) return null;
    const n = Number(smallest);
    if (Number.isNaN(n)) return null;
    return n / Math.pow(10, decimals);
}

export function toSmallest(decimalAmount: string | number, decimals = 6) {
    const n = Number(decimalAmount || 0);
    if (Number.isNaN(n)) return '0';
    return String(Math.round(n * Math.pow(10, decimals)));
}
