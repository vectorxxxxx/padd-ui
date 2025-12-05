"use client";

import { QueryClient, QueryClientProvider, type DefaultOptions } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";

const queryOptions: DefaultOptions = {
  queries: {
    refetchOnWindowFocus: false,
    refetchOnReconnect: true,
    staleTime: 5_000,
    gcTime: 60_000,
    retry: 1
  }
};

interface QueryProviderProps {
  children: ReactNode;
}

export function QueryProvider({ children }: QueryProviderProps) {
  const [client] = useState(() => new QueryClient({ defaultOptions: queryOptions }));

  return (
    <QueryClientProvider client={client}>
      {children}
    </QueryClientProvider>
  );
}
