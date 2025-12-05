import { useEffect, useState } from 'react';

const LOCAL_KEY = 'padd_username_cache_v1';
const memoryCache = new Map<string, string | null>();

function loadLocalCache(): Record<string, string> {
    try {
        const raw = localStorage.getItem(LOCAL_KEY);
        if (!raw) return {};
        return JSON.parse(raw || '{}');
    } catch {
        return {};
    }
}

function saveLocalCache(obj: Record<string, string>) {
    try {
        localStorage.setItem(LOCAL_KEY, JSON.stringify(obj));
    } catch {
        // ignore
    }
}

export function useUsername(userId?: string | null) {
    const [username, setUsername] = useState<string | null>(null);
    const [loading, setLoading] = useState<boolean>(false);

    useEffect(() => {
        if (!userId) {
            setUsername(null);
            setLoading(false);
            return;
        }

        if (memoryCache.has(userId)) {
            setUsername(memoryCache.get(userId) || null);
            setLoading(false);
            return;
        }

        // check localStorage
        const local = loadLocalCache();
        if (local[userId]) {
            memoryCache.set(userId, local[userId]);
            setUsername(local[userId]);
            setLoading(false);
            return;
        }

        let mounted = true;
        setLoading(true);
        (async () => {
            try {
                const base = (process && (process.env as any).NEXT_PUBLIC_API_URL) ? (process.env as any).NEXT_PUBLIC_API_URL.replace(/\/$/, '') : '';
                const url = base ? `${base}/api/users/${encodeURIComponent(userId)}` : `/api/users/${encodeURIComponent(userId)}`;
                const res = await fetch(url);
                if (!mounted) return;
                if (!res.ok) {
                    memoryCache.set(userId, null);
                    setUsername(null);
                    setLoading(false);
                    return;
                }
                const json = await res.json().catch(() => null);
                const uname = json?.data?.username ?? null;
                memoryCache.set(userId, uname);
                // persist to localStorage
                const cur = loadLocalCache();
                if (uname) {
                    cur[userId] = uname;
                    saveLocalCache(cur);
                }
                setUsername(uname);
            } catch (err) {
                memoryCache.set(userId, null);
                setUsername(null);
            } finally {
                if (mounted) setLoading(false);
            }
        })();

        return () => { mounted = false; };
    }, [userId]);

    return { username, loading } as { username: string | null; loading: boolean };
}

export default useUsername;
