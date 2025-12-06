import fs from 'fs/promises';
import { NextResponse } from 'next/server';
import { Vibrant } from 'node-vibrant/node';
import path from 'path';

const CACHE_DIR = path.join(process.cwd(), '.cache');
const CACHE_FILE = path.join(CACHE_DIR, 'dominant-colors.json');
const memoryCache = new Map<string, { primary: string; secondary: string }>();
let diskCacheLoaded = false;
const inFlight = new Map<string, Promise<Response | NextResponse>>();

async function ensureDiskCacheLoaded() {
    if (diskCacheLoaded) return;
    try {
        await fs.mkdir(CACHE_DIR, { recursive: true });
        const data = await fs.readFile(CACHE_FILE, 'utf-8').catch(() => null);
        if (data) {
            const obj = JSON.parse(data);
            for (const [k, v] of Object.entries(obj || {})) {
                memoryCache.set(k, v as any);
            }
        }
    } catch (e) {
        // ignore read errors
    }
    diskCacheLoaded = true;
}

async function persistDiskCache() {
    try {
        const obj: Record<string, { primary: string; secondary: string }> = {};
        for (const [k, v] of memoryCache.entries()) obj[k] = v;
        await fs.mkdir(CACHE_DIR, { recursive: true });
        await fs.writeFile(CACHE_FILE, JSON.stringify(obj), 'utf-8');
    } catch (e) {
        // ignore write errors
        console.error('[colors] failed to persist cache', e);
    }
}

function rgbArrayToString(a: number[] | undefined) {
    if (!a || a.length < 3) return '34,40,49';
    return `${Math.round(a[0])},${Math.round(a[1])},${Math.round(a[2])}`;
}

function extractRgb(entry: any): number[] | undefined {
    if (!entry) return undefined;
    try {
        if (typeof entry.getRgb === 'function') return entry.getRgb();
        if (Array.isArray(entry) && entry.length >= 3) return entry.map((n: any) => Number(n));
        if (entry.rgb && Array.isArray(entry.rgb) && entry.rgb.length >= 3) return entry.rgb.map((n: any) => Number(n));
        if (typeof entry.r === 'number' && typeof entry.g === 'number' && typeof entry.b === 'number') return [entry.r, entry.g, entry.b];
    } catch (e) {
        // ignore
    }
    return undefined;
}

export async function GET(req: Request) {
    await ensureDiskCacheLoaded();

    const url = new URL(req.url).searchParams.get('url');
    if (!url) return NextResponse.json({ error: 'missing url' }, { status: 400 });

    if (memoryCache.has(url)) {
        return NextResponse.json({ url, ...memoryCache.get(url) });
    }

    if (inFlight.has(url)) {
        return inFlight.get(url) as unknown as Promise<NextResponse>;
    }

    // helper: sleep
    const sleep = (ms: number) => new Promise((res) => setTimeout(res, ms));

    // helper: fetch with retries + simple backoff
    const DEFAULT_FETCH_HEADERS = {
        // use a browser-like User-Agent to reduce hosts rejecting non-browser clients
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36',
        'Accept': 'image/*,*/*;q=0.8'
    } as Record<string, string>;

    async function fetchWithRetries(u: string, opts: RequestInit = {}, retries = 2, delay = 300) {
        let attempt = 0;
        let lastErr: any = null;
        while (attempt <= retries) {
            try {
                // merge headers so callers can override
                const headers = Object.assign({}, DEFAULT_FETCH_HEADERS, (opts && (opts as any).headers) || {});
                const r = await fetch(u, Object.assign({}, opts, { headers }));
                if (r.ok) return r;
                // log non-ok response for easier debugging in production
                try {
                    const ct = r.headers.get('content-type') || '<no-content-type>';
                    console.warn(`[colors] fetch non-ok ${r.status} for ${u} content-type=${ct}`);
                } catch (e) {
                    // ignore header read errors
                }
                lastErr = new Error(`status:${r.status}`);
            } catch (e) {
                lastErr = e;
            }
            attempt++;
            if (attempt <= retries) await sleep(delay * attempt);
        }
        throw lastErr;
    }

    const work = (async () => {
        try {
            // Try original URL first (with retries)
            let res: Response;
            try {
                res = await fetchWithRetries(url, { cache: 'force-cache' }, 2, 250);
            } catch (e) {
                console.error('[colors] initial fetch failed', e);
                return NextResponse.json({ error: 'failed_to_fetch_image' }, { status: 502 });
            }

            // If content-type indicates webp or URL ends with .webp, attempt proxied PNG fetch with retries
            const initialContentType = (res.headers.get('content-type') || '').toLowerCase();
            if (initialContentType.includes('webp') || url.toLowerCase().endsWith('.webp')) {
                try {
                    const proxiedUrl = `https://images.weserv.nl/?url=${encodeURIComponent(url.replace(/^https?:\/\//i, ''))}&output=png`;
                    const proxied = await fetchWithRetries(proxiedUrl, { cache: 'force-cache' }, 2, 250);
                    if (proxied.ok) {
                        res = proxied;
                    } else {
                        console.error('[colors] proxy responded not ok', proxied.status);
                        // fall through and try to continue with original res (may still work)
                    }
                } catch (e) {
                    console.error('[colors] proxy fetch error', e);
                    // fallthrough: continue with original res if possible
                }
            }

            if (!res.ok) return NextResponse.json({ error: 'failed_to_fetch_image' }, { status: 502 });

            const ab = await res.arrayBuffer();
            const buffer = Buffer.from(ab);

            // Use node-vibrant to extract palette
            const palette = await Vibrant.from(buffer).getPalette();
            // Prefer Vibrant -> DarkVibrant -> Muted -> DarkMuted (handle v3 swatch objects or v4 arrays)
            const primary = rgbArrayToString(
                extractRgb(palette.Vibrant) ?? extractRgb(palette.DarkVibrant) ?? extractRgb(palette.Muted) ?? extractRgb(palette.DarkMuted)
            );
            const secondary = rgbArrayToString(
                extractRgb(palette.Muted) ?? extractRgb(palette.DarkMuted) ?? extractRgb(palette.Vibrant)
            );

            const out = { primary, secondary };
            memoryCache.set(url, out);
            // persist asynchronously
            persistDiskCache().catch(() => { });

            return NextResponse.json({ url, ...out });
        } catch (err) {
            console.error('[colors] extraction error', err);
            return NextResponse.json({ error: 'extraction_failed' }, { status: 500 });
        } finally {
            inFlight.delete(url);
        }
    })();

    inFlight.set(url, work as unknown as Promise<Response>);
    return work as unknown as Promise<NextResponse>;

}
