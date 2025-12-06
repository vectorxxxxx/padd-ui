"use client";

import {
  flexRender,
  getCoreRowModel,
  useReactTable,
  type ColumnDef
} from "@tanstack/react-table";
import { useVirtualizer } from "@tanstack/react-virtual";
import { Star } from "lucide-react";
import Link from "next/link";
import { useMemo, useRef } from "react";

import { Number } from "@/components/common/Number";
import { Button } from "@/components/ui/button";
import type { Market } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useUIStore } from "@/store/uiStore";

interface MarketsTableProps {
  data: Market[];
  height?: number;
}

export function MarketsTable({ data, height = 520 }: MarketsTableProps) {
  const pinned = useUIStore((state) => state.pinnedMarkets);
  const togglePinned = useUIStore((state) => state.togglePinned);
  const density = useUIStore((state) => state.density);
  const containerRef = useRef<HTMLDivElement>(null);

  const columns = useMemo<ColumnDef<Market>[]>(
    () => [
      {
        id: "pin",
        header: "",
        cell: ({ row }) => {
          const symbol = row.original.symbol;
          const active = pinned.includes(symbol);
          return (
            <button
              type="button"
              className={cn(
                "rounded-full border border-transparent p-1 text-muted-foreground transition-colors",
                active && "border-border text-accent"
              )}
              onClick={() => togglePinned(symbol)}
            >
              <Star className={cn("h-4 w-4", active && "fill-current")} />
            </button>
          );
        },
        size: 50
      },
      {
        accessorKey: "symbol",
        header: "Symbol",
        cell: ({ row }) => (
          <div>
            <p className="font-semibold">{row.original.symbol}</p>
            <p className="text-xs text-muted-foreground">{row.original.name}</p>
          </div>
        ),
        size: 140
      },
      {
        accessorKey: "price",
        header: "Price",
        cell: ({ row }) => <Number value={row.original.price} format="usd" />,
        size: 100
      },
      {
        id: "market_cap",
        header: "Market Cap",
        cell: ({ row }) => {
          const m = (row.original as any).market_cap ?? (row.original as any).mcap ?? (row.original as any).usd_market_cap ?? null;
          return <Number value={m} format="usd" compact />;
        },
        size: 140
      },
      {
        accessorKey: "change24h",
        header: "24h %",
        cell: ({ row }) => (
          <Number value={row.original.change24h / 100} format="percent" emphasizeSign />
        ),
        size: 100
      },
      {
        accessorKey: "volume24h",
        header: "24h Vol",
        cell: ({ row }) => <Number value={row.original.volume24h} format="usd" compact />,
        size: 120
      },
      {
        accessorKey: "openInterest",
        header: "OI",
        cell: ({ row }) => <Number value={row.original.openInterest} format="usd" compact />,
        size: 120
      },
      {
        accessorKey: "fundingRate",
        header: "Funding",
        cell: ({ row }) => <Number value={row.original.fundingRate} format="percent" />,
        size: 100
      },
      {
        accessorKey: "utilization",
        header: "Util",
        cell: ({ row }) => (
          <div className="h-2 w-24 rounded-full bg-border/60">
            <div
              className="h-2 rounded-full bg-primary"
              style={{ width: `${Math.min(row.original.utilization * 100, 100)}%` }}
            />
          </div>
        ),
        size: 120
      },
      {
        id: "actions",
        header: "",
        cell: ({ row }) => (
          <Button asChild variant="ghost" size="sm" className="text-primary">
            <Link href={`/trade/${row.original.symbol}`}>Trade</Link>
          </Button>
        ),
        size: 80
      }
    ],
    [pinned, togglePinned]
  );

  const table = useReactTable({
    data,
    columns,
    getCoreRowModel: getCoreRowModel(),
    initialState: {
      sorting: [{ id: "market_cap", desc: true }]
    }
  });

  const rows = table.getRowModel().rows;
  const rowVirtualizer = useVirtualizer({
    count: rows.length,
    // listen to the page/main scroll so header and filters can be sticky while table virtualizes
    getScrollElement: () => (typeof document !== "undefined" ? (document.scrollingElement || document.documentElement) : null),
    estimateSize: () => (density === "compact" ? 44 : 56),
    overscan: 12
  });

  return (
    <div className="rounded-2xl border border-border/60 bg-panel/60">
      <div className="flex items-center justify-between border-b border-border/60 px-4 py-3">
        <p className="text-sm font-semibold text-muted-foreground">Markets</p>
        <span className="text-xs text-muted-foreground">{data.length} listed</span>
      </div>
      <div className="w-full overflow-x-auto">
        <div className="min-w-max">
          <div className="grid grid-cols-[50px_160px_120px_120px_140px_140px_110px_140px_100px] border-b border-border/60 px-4 py-2 text-xs uppercase tracking-[0.3em] text-muted-foreground">
            {table.getHeaderGroups().map((headerGroup) =>
              headerGroup.headers.map((header) => (
                <div key={header.id} className="pr-2">
                  {header.isPlaceholder ? null : flexRender(header.column.columnDef.header, header.getContext())}
                </div>
              ))
            )}
          </div>
          <div ref={containerRef}>
            <div style={{ height: rowVirtualizer.getTotalSize(), position: "relative" }}>
              {rowVirtualizer.getVirtualItems().map((virtualRow) => {
                const row = rows[virtualRow.index];
                return (
                  <div
                    key={row.id}
                    className={cn(
                      "grid grid-cols-[50px_160px_120px_120px_140px_140px_110px_140px_100px] items-center px-4",
                      virtualRow.index % 2 === 0 ? "bg-panel/30" : "bg-panel/10"
                    )}
                    style={{ position: "absolute", top: 0, left: 0, width: "100%", transform: `translateY(${virtualRow.start}px)` }}
                  >
                    {row.getVisibleCells().map((cell) => (
                      <div key={cell.id} className="py-3 pr-2">
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </div>
                    ))}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
