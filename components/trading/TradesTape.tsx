"use client";

import { useEffect, useRef } from "react";

import { Number } from "@/components/common/Number";
import { formatTimestamp } from "@/lib/format";
import type { Trade } from "@/lib/types";
import { cn } from "@/lib/utils";

interface TradesTapeProps {
  trades?: Trade[];
  // accept either a numeric pixel height or a string like '100%'
  height?: number | string;
  noWrapper?: boolean;
}

export function TradesTape({ trades = [], height = 320, noWrapper = false }: TradesTapeProps) {
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!listRef.current) return;
    listRef.current.scrollTop = 0;
  }, [trades]);

  // If the caller wants to provide their own card wrapper (e.g. to keep a
  // consistent layout), allow rendering only the inner list by setting
  // `noWrapper={true}`.
  if (noWrapper) {
    // Render only the plain list (no wrappers, no scrolling). Caller may
    // provide an outer card and scrolling container.
    return (
      <div ref={listRef} className="divide-y divide-border/40">
        {trades.map((trade) => (
          <div
            key={trade.id}
            className="flex items-center justify-between px-4 py-2 text-xs font-medium"
          >
            <span className="text-muted-foreground">{formatTimestamp(trade.timestamp)}</span>
            <Number
              value={trade.price}
              format="number"
              className={cn(
                "font-semibold",
                trade.side === "buy" ? "text-success-foreground" : "text-danger-foreground"
              )}
            />
            <span className="text-muted-foreground">{trade.size.toFixed(3)}</span>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-border/60 bg-panel/60">
      <header className="flex items-center justify-between px-4 py-3">
        <p className="text-sm font-semibold text-muted-foreground">Trades</p>
        <span className="text-xs text-muted-foreground">{trades.length} fills</span>
      </header>
      <div
        ref={listRef}
        className="divide-y divide-border/40 overflow-y-auto"
        style={typeof height === 'number' ? { maxHeight: height } : { maxHeight: height }}
      >
        {trades.map((trade) => (
          <div
            key={trade.id}
            className="flex items-center justify-between px-4 py-2 text-xs font-medium"
          >
            <span className="text-muted-foreground">{formatTimestamp(trade.timestamp)}</span>
            <Number
              value={trade.price}
              format="number"
              className={cn(
                "font-semibold",
                trade.side === "buy" ? "text-success-foreground" : "text-danger-foreground"
              )}
            />
            <span className="text-muted-foreground">{trade.size.toFixed(3)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
