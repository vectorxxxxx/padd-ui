"use client";

import { useQuery } from "@tanstack/react-query";
import { GmgnSnapshot, normalizeGmgnToken, Token } from "../types/gmgn";

export function useGmgnSample() {
    return useQuery<Token[]>({
        queryKey: ["gmgnSample"],
        queryFn: async () => {
            const res = await fetch('/api/mock/gmgn');
            if (!res.ok) throw new Error(`Failed to fetch gmgn sample: ${res.status}`);
            const json = (await res.json()) as GmgnSnapshot;

            // prefer data.new_creation, fallback to data.new or top-level structures
            const rawTokens = json?.data?.new_creation ?? json?.data?.new ?? json?.data?.tokens ?? [];
            return (rawTokens as any[]).map(normalizeGmgnToken);
        },
        staleTime: 1000 * 60 * 5,
    });
}
