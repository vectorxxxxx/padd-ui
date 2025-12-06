"use client";

import { Share2, Star } from "lucide-react";
import React from "react";

import { Number } from "@/components/common/Number";
import { Button } from "@/components/ui/button";
import { formatCountdown } from "@/lib/format";
import type { MarketTicker } from "@/lib/types";
import { cn } from "@/lib/utils";

interface MarketHeaderProps {
  ticker?: MarketTicker;
  children?: React.ReactNode;
}

const fields: Array<{ label: string; key: keyof MarketTicker; format?: "usd" | "percent" }> = [
  { label: "Index", key: "indexPrice", format: "usd" },
  { label: "Fair", key: "fairPrice", format: "usd" },
  { label: "OI", key: "openInterest", format: "usd" },
  { label: "Funding", key: "fundingRate", format: "percent" }
];

export function MarketHeader({ ticker }: MarketHeaderProps) {
  if (!ticker) {
    return (
      <div className="rounded-2xl border border-border/60 bg-panel/60 p-4 text-sm text-muted-foreground">
        Loading ticker…
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-border/60 bg-panel/60 p-4">
      <div className="flex flex-wrap items-center gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.4em] text-muted-foreground">{ticker.symbol}</p>
          <div className="flex items-baseline gap-3">
            <Number value={ticker.price} format="usd" bold className="text-3xl" />
            <Number value={ticker.change24h / 100} format="percent" emphasizeSign />
          </div>
        </div>
        <div className="flex flex-1 flex-wrap gap-6 text-xs text-muted-foreground">
          {fields.map((field) => (
            <div key={field.key}>
              <p className="uppercase tracking-[0.3em]">{field.label}</p>
              <Number
                value={ticker[field.key] as number}
                format={field.format === "percent" ? "percent" : "usd"}
                emphasizeSign={field.format === "percent"}
              />
            </div>
          ))}
          <div>
            <p className="uppercase tracking-[0.3em]">Next Funding</p>
            <span className="text-foreground">{formatCountdown(ticker.fundingETA)}</span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="icon" className="rounded-full">
            <Share2 className="h-4 w-4" />
          </Button>
          <Button variant="outline" size="icon" className="rounded-full">
            <Star className={cn("h-4 w-4", "text-muted-foreground")} />
          </Button>
        </div>
      </div>
      {/** Optional area to render a chart inside the header (e.g. compact view) */}
      {children ? <div className="mt-4">{children}</div> : null}
    </div>
  );
}
