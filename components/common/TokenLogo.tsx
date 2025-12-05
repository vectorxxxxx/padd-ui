"use client";

import Image from "next/image";
import { cn } from "@/lib/utils";

interface TokenLogoProps {
  symbol: string;
  src?: string;
  size?: number;
}

export function TokenLogo({ symbol, src, size = 28 }: TokenLogoProps) {
  if (src) {
    return (
      <Image
        src={src}
        alt={symbol}
        width={size}
        height={size}
        className="rounded-full border border-border object-cover"
      />
    );
  }

  return (
    <span
      style={{ width: size, height: size }}
      className={cn(
        "inline-flex items-center justify-center rounded-full border border-border bg-panel text-xs font-semibold uppercase tracking-tight"
      )}
    >
      {symbol.slice(0, 3)}
    </span>
  );
}
