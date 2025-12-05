"use client";

import { useEffect, useState } from "react";

export function useWalletReady() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let mounted = true;
    if (mounted) {
      setReady(typeof window !== "undefined");
    }
    return () => {
      mounted = false;
    };
  }, []);

  return ready;
}
