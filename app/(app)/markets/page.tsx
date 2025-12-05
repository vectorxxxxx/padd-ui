"use client";

import { useEffect, useRef, useState } from "react";

import { SegmentedTabs } from "@/components/common/SegmentedTabs";
import { SkeletonRow } from "@/components/common/SkeletonRow";
import { MarketsTable } from "@/components/markets/MarketsTable";
import { NewTokensList } from "@/components/markets/NewTokensList";
import { Button } from "@/components/ui/button";
import { useMarkets } from "@/hooks/useMarkets";
import { useNewTokensSSE } from "@/hooks/useNewTokensSSE";
import { useUIStore } from "@/store/uiStore";

export default function MarketsPage() {
  const { data, isLoading } = useMarkets();
  const density = useUIStore((state) => state.density);
  const setDensity = useUIStore((state) => state.setDensity);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("live");
  const headerRef = useRef<HTMLDivElement | null>(null);
  const [headerHeight, setHeaderHeight] = useState<number>(0);
  // enable SSE when viewing 'new', 'pump' or 'live' (completed) buckets so we can stream tokens
  const { tokens: newTokens, isLoading: isNewLoading } = useNewTokensSSE(
    filter === "pump" || filter === "live",
    filter === "pump" ? "pump" : /* live */ "completed"
  );

  // If viewing the 'live' bucket, filter out tokens below 30k market cap
  const displayedNewTokens = (newTokens || []).filter((t) => {
    if (filter !== 'live') return true;
    const mc = Number((t as any).market_cap ?? (t as any).marketCap ?? (t as any).mc ?? (t as any).mcp ?? (t as any).usd_market_cap ?? 0);
    return !Number.isNaN(mc) && mc >= 30000;
  });

  const filtered = (data ?? []).filter((market) => {
    const matchesSearch =
      !search || market.symbol.toLowerCase().includes(search.toLowerCase()) || market.name.toLowerCase().includes(search.toLowerCase());

    if (!matchesSearch) return false;

    switch (filter) {
      case "new":
        return market.isNew;
      case "pump":
        // client-side fallback: show markets marked as nearCompletion or pump-like
        // where server-side SSE will provide a better set; this helps UX if SSE isn't enabled
        return ((market as any).tags?.includes?.("pump") || (market as any).isNearCompletion) || false;
      case "live":
        // show only live markets and exclude those below 30k market cap
        if (market.status !== "live") return false;
        // try multiple common market cap keys and coerce to Number
        const mc = Number((market as any).market_cap ?? (market as any).marketCap ?? (market as any).mc ?? (market as any).mcp ?? 0);
        return !Number.isNaN(mc) && mc >= 30000;
      default:
        return true;
    }
  });

  // Ensure Markets page defaults to 'compact' (card/grid) density on first render
  useEffect(() => {
    if (density !== "compact") setDensity("compact");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // measure header height and update state so list panels can subtract it from 100vh
  useEffect(() => {
    function measure() {
      try {
        const h = headerRef.current?.offsetHeight ?? 0;
        setHeaderHeight(h);
      } catch {
        setHeaderHeight(0);
      }
    }
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);

  return (
    <div className="space-y-6">
      <header ref={headerRef}>
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">Trenches</p>
            <h1 className="text-2xl font-semibold">popular launchpad tokens</h1>

            <div className="mt-4 flex items-center gap-3">
              <div className="flex flex-wrap gap-2">
                {[
                  { label: "On Curve", value: "pump" },
                  { label: "Live", value: "live" }
                ].map((item) => (
                  <Button
                    key={item.value}
                    variant={filter === item.value ? "default" : "outline"}
                    size="sm"
                    onClick={() => setFilter(item.value)}
                  >
                    {item.label}
                  </Button>
                ))}
              </div>
            </div>
          </div>

          <div className="shrink-0">
            <SegmentedTabs
              options={[
                { label: "Compact", value: "compact" },
                { label: "Comfort", value: "comfortable" }
              ]}
              value={density}
              onChange={(value) => setDensity(value as any)}
              dense
            />
          </div>
        </div>
      </header>

      {filter === "pump" || filter === "live" ? (
        // show tokens from backend when 'new', 'pump' or 'live' is selected
        isNewLoading ? (
          // keep the same panel sizing as NewTokensList so the layout
          // doesn't jump while loading — header + scrollable skeleton area
          <div
            className={`rounded-2xl ${density === 'compact' ? '' : 'border border-border/60'} bg-panel/60 flex flex-col`}
            style={{ height: `calc(100vh - 64px - ${headerHeight}px)` }}
          >
            {/* header removed */}
            <div className="flex-1 overflow-y-auto px-4 py-3">
              {Array.from({ length: 6 }).map((_, idx) => (
                <SkeletonRow key={idx} columns={3} />
              ))}
            </div>
          </div>
        ) : (
          <NewTokensList
            tokens={displayedNewTokens}
            search={search}
            density={density}
            title={filter === 'pump' ? 'On Curve / Near completion' : 'Live tokens'}
            headerHeight={headerHeight}
          />
        )
      ) : isLoading ? (
        <div className={`space-y-3 rounded-2xl ${density === 'compact' ? '' : 'border border-border/60'} bg-panel/60 p-4`}>
          {Array.from({ length: 5 }).map((_, idx) => (
            <SkeletonRow key={idx} columns={5} />
          ))}
        </div>
      ) : (
        <MarketsTable data={filtered} />
      )}
    </div>
  );
}
