"use client";

import { useMemo, useRef } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";

import type { OrderbookSnapshot } from "@/lib/types";
import { Number } from "@/components/common/Number";
import { cn } from "@/lib/utils";

interface OrderbookProps {
  snapshot?: OrderbookSnapshot;
  height?: number;
}

export function Orderbook({ snapshot, height = 320 }: OrderbookProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const rows = Math.max(snapshot?.bids.length ?? 0, snapshot?.asks.length ?? 0);

  const { bids, asks, mid } = useMemo(() => {
    if (!snapshot) return { bids: [], asks: [], mid: 0 };
    const highestBid = snapshot.bids[0]?.price ?? 0;
    const lowestAsk = snapshot.asks[0]?.price ?? 0;
    const mid = highestBid && lowestAsk ? (highestBid + lowestAsk) / 2 : highestBid || lowestAsk;
    return {
      bids: snapshot.bids,
      asks: snapshot.asks,
      mid
    };
  }, [snapshot]);

  const virtualizer = useVirtualizer({
    count: rows,
    getScrollElement: () => containerRef.current,
    estimateSize: () => 28,
    overscan: 8
  });

  return (
    <div className="rounded-2xl border border-border/60 bg-panel/60">
      <header className="flex items-center justify-between px-4 py-3">
        <div>
          <p className="text-sm font-semibold text-muted-foreground">Orderbook</p>
          <p className="text-xs text-muted-foreground/80">Price, Size, Cumulative</p>
        </div>
        <span className="rounded-full border border-border/60 px-3 py-1 text-xs text-muted-foreground">
          Depth
        </span>
      </header>
      <div
        ref={containerRef}
        className="relative w-full overflow-y-auto border-t border-border/60"
        style={{ height }}
      >
        <div style={{ height: `${virtualizer.getTotalSize()}px`, position: "relative" }}>
          {virtualizer.getVirtualItems().map((virtualRow) => {
            const bid = bids[virtualRow.index];
            const ask = asks[virtualRow.index];
            return (
              <div
                key={virtualRow.key}
                className="absolute flex w-full items-center px-4 text-xs"
                style={{ transform: `translateY(${virtualRow.start}px)`, height: virtualRow.size }}
              >
                <OrderbookRow
                  level={bid}
                  side="bid"
                  className="w-1/2 pr-2"
                  highlight={virtualRow.index === 0}
                />
                <OrderbookRow
                  level={ask}
                  side="ask"
                  className="w-1/2 pl-2 text-right"
                  highlight={virtualRow.index === 0}
                />
              </div>
            );
          })}
        </div>
      </div>
      <footer className="border-t border-border/60 px-4 py-3 text-sm">
        <div className="flex items-baseline gap-2">
          <span className="text-muted-foreground">Mid</span>
          <Number value={mid} format="number" className="font-semibold text-foreground" />
        </div>
      </footer>
    </div>
  );
}

interface OrderbookRowProps {
  level?: { price: number; size: number; cumulative: number };
  side: "bid" | "ask";
  className?: string;
  highlight?: boolean;
}

function OrderbookRow({ level, side, className, highlight }: OrderbookRowProps) {
  if (!level) {
    return <div className={cn("text-muted-foreground/30", className)}>—</div>;
  }
  const bg =
    side === "bid"
      ? "bg-success/10 hover:bg-success/20"
      : "bg-danger/10 hover:bg-danger/20";

  return (
    <div
      className={cn(
        "flex items-center justify-between rounded px-2 py-1 font-mono text-[11px] transition-colors",
        className,
        highlight && bg
      )}
    >
      <span className={cn(side === "bid" ? "text-success-foreground" : "text-danger-foreground")}>
        {level.price.toFixed(4)}
      </span>
      <span className="text-foreground">{level.size.toFixed(2)}</span>
      <span className="text-muted-foreground">{level.cumulative.toFixed(2)}</span>
    </div>
  );
}
