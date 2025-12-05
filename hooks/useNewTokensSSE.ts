"use client";

import { useEffect, useRef, useState } from "react";

type SSEToken = any;

export function useNewTokensSSE(enabled: boolean, bucket: "new" | "pump" | "completed" = "new") {
    const [tokens, setTokens] = useState<SSEToken[]>([]);
    const [isLoading, setIsLoading] = useState<boolean>(enabled);
    const [error, setError] = useState<string | null>(null);
    const esRef = useRef<EventSource | null>(null);
    const retryRef = useRef<{ count: number; timeoutId: any }>({ count: 0, timeoutId: null });

    // compute API base: allow NEXT_PUBLIC_API_URL override, otherwise when running
    // the UI locally assume backend is on localhost:5000 so EventSource targets it
    const API_BASE = (typeof window !== 'undefined')
        ? (process.env.NEXT_PUBLIC_API_URL || (window.location.hostname === 'localhost' ? 'http://localhost:5000' : ''))
        : (process.env.NEXT_PUBLIC_API_URL || '');

    // Helper to perform an initial fetch for the provided bucket
    const fetchSnapshot = async (which: typeof bucket) => {
        try {
            const url = API_BASE ? `${API_BASE}/api/gmgn/tokens` : '/api/gmgn/tokens';
            const res = await fetch(url);
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const json = await res.json();
            if (which === 'pump') setTokens(json?.nearCompletion || []);
            else if (which === 'completed') setTokens(json?.completed || []);
            else setTokens(json?.new || []);
        } catch (err) {
            console.warn('[useNewTokensSSE] initial fetch failed', err);
        } finally {
            setIsLoading(false);
        }
    };

    // Helper to (re)connect EventSource for a given bucket
    const connectForBucket = (which: typeof bucket) => {
        try {
            // close any existing connection first
            if (esRef.current) {
                try { esRef.current.close(); } catch (_) { }
                esRef.current = null;
            }

            const esUrl = API_BASE ? `${API_BASE}/api/gmgn/tokens/stream` : '/api/gmgn/tokens/stream';
            const es = new EventSource(esUrl);
            esRef.current = es;

            es.onopen = () => {
                console.log('[useNewTokensSSE] SSE open', { url: esUrl, readyState: es.readyState, bucket: which });
                setError(null);
                retryRef.current.count = 0;
            };

            es.onmessage = (ev) => {
                try {
                    const payload = JSON.parse(ev.data);
                    const type = payload.type;
                    if (type === 'initial_state') {
                        if (which === 'pump') setTokens(payload?.data?.nearCompletion || []);
                        else if (which === 'completed') setTokens(payload?.data?.completed || []);
                        else setTokens(payload?.data?.new || []);
                        setIsLoading(false);
                    } else if (type === 'near_completion_snapshot' && which === 'pump') {
                        setTokens(payload.tokens || []);
                    } else if (type === 'completed_snapshot' && which === 'completed') {
                        setTokens(payload.tokens || []);
                    } else if (type === 'new_tokens') {
                        // apply new token inserts only for the 'new' bucket
                        // so that pump/completed views aren't polluted by fresh creations
                        if (which === 'new') {
                            setTokens((prev) => {
                                const incoming = payload.tokens || [];
                                const seen = new Set(prev.map((t: any) => t.address));
                                const added = incoming.filter((t: any) => !seen.has(t.address));
                                return [...added, ...prev].slice(0, 200);
                            });
                        }
                    } else if (type === 'token_updates') {
                        const updates = payload.tokens || [];
                        setTokens((prev) => {
                            const byAddress = new Map(prev.map((t: any) => [t.address, t]));
                            // only apply updates to tokens that already exist in the list
                            updates.forEach((u: any) => {
                                if (u.address && byAddress.has(u.address)) {
                                    byAddress.set(u.address, { ...byAddress.get(u.address), ...u });
                                }
                            });
                            return Array.from(byAddress.values());
                        });
                    }
                } catch (err) {
                    console.warn('[useNewTokensSSE] failed parsing SSE payload', err);
                }
            };

            es.onerror = (ev) => {
                console.error('[useNewTokensSSE] SSE error', ev);
                setError('SSE connection error');
                try { es.close(); } catch (_) { }
                esRef.current = null;

                const attempt = retryRef.current.count ?? 0;
                const delay = Math.min(30000, 1000 * Math.pow(2, attempt));
                retryRef.current.count = attempt + 1;
                if (retryRef.current.timeoutId) clearTimeout(retryRef.current.timeoutId);
                retryRef.current.timeoutId = setTimeout(() => connectForBucket(which), delay);
            };
        } catch (err) {
            console.error('[useNewTokensSSE] EventSource failed to initialize', err);
            setError(String((err as any)?.message || err));
            const attempt = retryRef.current.count ?? 0;
            const delay = Math.min(30000, 1000 * Math.pow(2, attempt));
            retryRef.current.count = attempt + 1;
            if (retryRef.current.timeoutId) clearTimeout(retryRef.current.timeoutId);
            retryRef.current.timeoutId = setTimeout(() => connectForBucket(which), delay);
        }
    };

    // Effect: start/stop based on enabled (mount/unmount behavior)
    useEffect(() => {
        if (!enabled) {
            setIsLoading(false);
            if (esRef.current) try { esRef.current.close(); } catch (_) { }
            esRef.current = null;
            return;
        }

        // when enabling, fetch snapshot and connect for current bucket
        setIsLoading(true);
        setError(null);
        fetchSnapshot(bucket);
        connectForBucket(bucket);

        return () => {
            if (esRef.current) try { esRef.current.close(); } catch (_) { }
            esRef.current = null;
            if (retryRef.current.timeoutId) clearTimeout(retryRef.current.timeoutId);
        };
    }, [enabled]);

    // Effect: when bucket changes, if enabled reconnect to the new bucket
    useEffect(() => {
        if (!enabled) return;
        setIsLoading(true);
        fetchSnapshot(bucket);
        connectForBucket(bucket);
    }, [bucket]);

    return { tokens, isLoading, error } as const;
}
