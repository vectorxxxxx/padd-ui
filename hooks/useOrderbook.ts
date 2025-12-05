"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";

import { fetchOrderbook } from "@/lib/paddClient";
import { streamOrderbook } from "@/lib/sockets";
import type { OrderbookSnapshot } from "@/lib/types";

export function useOrderbook(symbol: string) {
  const queryClient = useQueryClient();

  const query = useQuery<OrderbookSnapshot>({
    queryKey: ["orderbook", symbol],
    queryFn: () => fetchOrderbook(symbol),
    refetchInterval: 20_000,
    enabled: Boolean(symbol)
  });

  useEffect(() => {
    if (!symbol) return;
    const unsubscribe = streamOrderbook(symbol, (snapshot) => {
      queryClient.setQueryData<OrderbookSnapshot>(["orderbook", symbol], snapshot);
    });
    return unsubscribe;
  }, [queryClient, symbol]);

  return query;
}
