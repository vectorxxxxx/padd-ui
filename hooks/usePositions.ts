"use client";

import { useQuery } from "@tanstack/react-query";

import { fetchPositions } from "@/lib/paddClient";
import type { Position } from "@/lib/types";

export function usePositions() {
  return useQuery<Position[]>({
    queryKey: ["positions"],
    queryFn: fetchPositions,
    refetchInterval: 25_000
  });
}
