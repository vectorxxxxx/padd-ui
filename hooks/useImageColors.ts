import { useEffect, useState } from 'react';

type ColorPair = { primary: string; secondary: string } | null;

const memoryCache = new Map<string, ColorPair>();
const LOCAL_KEY = 'imageColorCacheV1';

function loadLocalCache() {
    try {
        const raw = typeof window !== 'undefined' ? localStorage.getItem(LOCAL_KEY) : null;
        if (!raw) return;
        const obj = JSON.parse(raw);
        Object.entries(obj).forEach(([k, v]) => memoryCache.set(k, v as ColorPair));
    } catch (e) {
        // ignore
    }
}

function persistLocalCache() {
    try {
        const obj: Record<string, ColorPair> = {};
        for (const [k, v] of memoryCache.entries()) obj[k] = v;
        localStorage.setItem(LOCAL_KEY, JSON.stringify(obj));
    } catch (e) {
        // ignore
    }
}

export function useImageColors(url?: string | null) {
    const [colors, setColors] = useState<ColorPair>(() => (url && memoryCache.has(url) ? memoryCache.get(url)! : null));
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        if (typeof window === 'undefined') return;
        loadLocalCache();
    }, []);

    useEffect(() => {
        let cancelled = false;
        if (!url) return;
        if (memoryCache.has(url)) {
            setColors(memoryCache.get(url)!);
            return;
        }
        setLoading(true);
        const controller = new AbortController();

        // fetch with retries + exponential backoff
        async function fetchWithRetries(u: string, opts: RequestInit = {}, retries = 2, delay = 250) {
            let attempt = 0;
            let lastErr: any = null;
            while (attempt <= retries && !cancelled) {
                try {
                    const r = await fetch(u, { ...opts, signal: controller.signal });
                    if (!r.ok) throw new Error(`status:${r.status}`);
                    return r;
                } catch (e) {
                    lastErr = e;
                    attempt++;
                    if (attempt <= retries && !cancelled) {
                        // backoff delay
                        await new Promise((res) => setTimeout(res, delay * attempt));
                    }
                }
            }
            throw lastErr;
        }

        (async () => {
            try {
                const res = await fetchWithRetries(`/api/colors?url=${encodeURIComponent(url)}`, {}, 2, 250);
                const json = await res.json();
                const out = { primary: json.primary, secondary: json.secondary } as ColorPair;
                memoryCache.set(url, out);
                if (!cancelled) setColors(out);
                try { persistLocalCache(); } catch { }
            } catch (err) {
                // ignore transient failures; leave colors null
            } finally {
                if (!cancelled) setLoading(false);
            }
        })();

        return () => { cancelled = true; controller.abort(); };
    }, [url]);

    return { colors, loading } as { colors: ColorPair; loading: boolean };
}
