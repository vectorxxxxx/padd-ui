"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";

import { fetchTrades } from "@/lib/paddClient";
import { streamTrades } from "@/lib/sockets";
import type { Trade } from "@/lib/types";

const MAX_TRADES = 100;

export function useTrades(symbol: string) {
  const queryClient = useQueryClient();

  const query = useQuery<Trade[]>({
    queryKey: ["trades", symbol],
    queryFn: () => fetchTrades(symbol),
    enabled: Boolean(symbol),
    refetchInterval: 45_000
  });

  useEffect(() => {
    if (!symbol) return;
    const unsubscribe = streamTrades(symbol, (trade) => {
      queryClient.setQueryData<Trade[]>(["trades", symbol], (prev = []) => {
        const next = [trade, ...prev];
        return next.slice(0, MAX_TRADES);
      });
    });
    return unsubscribe;
  }, [queryClient, symbol]);

  return query;
}
