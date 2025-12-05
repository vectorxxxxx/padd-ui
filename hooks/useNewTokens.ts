"use client";

import { useQuery } from "@tanstack/react-query";

export function useNewTokens() {
    return useQuery<any[]>({
        queryKey: ["newTokens"],
        queryFn: async () => {
            // Allow overriding backend base URL via NEXT_PUBLIC_API_URL for local dev
            const API_BASE = (typeof window !== 'undefined')
                ? (process.env.NEXT_PUBLIC_API_URL || (window.location.hostname === 'localhost' ? 'http://localhost:5000' : ''))
                : (process.env.NEXT_PUBLIC_API_URL || '');

            const url = API_BASE ? `${API_BASE}/api/gmgn/tokens` : '/api/gmgn/tokens';
            const res = await fetch(url);
            if (!res.ok) throw new Error(`Failed to fetch new tokens (HTTP ${res.status})`);
            const json = await res.json();
            // server snapshot shape: { new: [...], nearCompletion: [...], completed: [...] }
            return json?.new || [];
        },
        refetchInterval: 10_000 // refresh every 10s
    });
}
