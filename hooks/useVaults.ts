"use client";

import { useQuery } from "@tanstack/react-query";

import { fetchVaults } from "@/lib/paddClient";
import type { Vault } from "@/lib/types";

export function useVaults() {
  return useQuery<Vault[]>({
    queryKey: ["vaults"],
    queryFn: fetchVaults,
    refetchInterval: 60_000
  });
}
