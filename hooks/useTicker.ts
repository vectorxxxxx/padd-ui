"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";

import { fetchTicker } from "@/lib/paddClient";
import { streamTicker } from "@/lib/sockets";
import type { MarketTicker } from "@/lib/types";

export function useTicker(symbol: string) {
  const queryClient = useQueryClient();

  const query = useQuery<MarketTicker>({
    queryKey: ["ticker", symbol],
    queryFn: () => fetchTicker(symbol),
    refetchInterval: 45_000,
    enabled: Boolean(symbol)
  });

  useEffect(() => {
    if (!symbol) return;
    const unsubscribe = streamTicker(symbol, (payload) => {
      queryClient.setQueryData<MarketTicker>(["ticker", symbol], (prev) => ({
        ...prev,
        ...payload
      }));
    });
    return unsubscribe;
  }, [queryClient, symbol]);

  return query;
}
