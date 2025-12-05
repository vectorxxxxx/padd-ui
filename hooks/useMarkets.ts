"use client";

import { useQuery } from "@tanstack/react-query";

import { fetchMarkets } from "@/lib/paddClient";
import type { Market } from "@/lib/types";

export function useMarkets() {
  return useQuery<Market[]>({
    queryKey: ["markets"],
    queryFn: fetchMarkets,
    refetchInterval: 30_000
  });
}
