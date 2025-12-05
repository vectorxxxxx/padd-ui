"use client";

import { useState } from "react";

import { Number } from "@/components/common/Number";
import { SegmentedTabs } from "@/components/common/SegmentedTabs";
import { MOCK_LEADERBOARD } from "@/lib/constants";

const tabs = [
  { label: "PnL", value: "pnl" },
  { label: "ROI", value: "roi" },
  { label: "Winrate", value: "winRate" }
];

const ranges = [
  { label: "24h", value: "24h" },
  { label: "7d", value: "7d" },
  { label: "30d", value: "30d" }
];

export default function LeaderboardPage() {
  const [metric, setMetric] = useState("pnl");
  const [range, setRange] = useState("7d");

  const filtered = MOCK_LEADERBOARD.filter((entry) => entry.range === range);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">Leaderboard</p>
          <h1 className="text-2xl font-semibold text-foreground">Vault creators & traders</h1>
        </div>
        <SegmentedTabs options={ranges} value={range} onChange={setRange} />
      </header>
      <SegmentedTabs options={tabs} value={metric} onChange={setMetric} />
      <div className="grid gap-4 md:grid-cols-3">
        {filtered.map((entry) => (
          <article key={entry.rank} className="space-y-4 rounded-2xl border border-border/60 bg-panel/60 p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs uppercase tracking-[0.3em] text-muted-foreground">#{entry.rank}</span>
              <span className="rounded-full border border-border/60 px-3 py-1 text-[10px] uppercase tracking-[0.3em] text-muted-foreground">
                {entry.range}
              </span>
            </div>
            <h2 className="text-xl font-semibold text-foreground">{entry.handle}</h2>
            <div className="text-sm text-muted-foreground">
              <p>PnL · <Number value={entry.pnl} format="usd" emphasizeSign /></p>
              <p>ROI · <Number value={entry.roi} format="percent" emphasizeSign /></p>
              <p>Winrate · {(entry.winRate * 100).toFixed(1)}%</p>
            </div>
            <Sparkline values={entry.sparkline} metric={metric} />
          </article>
        ))}
      </div>
    </div>
  );
}

function Sparkline({ values, metric }: { values: number[]; metric: string }) {
  const max = Math.max(...values);
  const min = Math.min(...values);
  const points = values
    .map((value, idx) => {
      const x = (idx / (values.length - 1)) * 100;
      const y = ((value - min) / (max - min || 1)) * 100;
      return `${x},${100 - y}`;
    })
    .join(" ");
  return (
    <svg viewBox="0 0 100 100" className="h-16 w-full rounded bg-background/40">
      <polyline
        fill="none"
        stroke={
          metric === "pnl" ? "hsl(var(--padd-primary))" : metric === "roi" ? "hsl(var(--padd-success))" : "hsl(var(--padd-accent))"
        }
        strokeWidth="2"
        points={points}
      />
    </svg>
  );
}
