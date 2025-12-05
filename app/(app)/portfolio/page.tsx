"use client";

import { useMemo } from "react";

import { usePositions } from "@/hooks/usePositions";
import { PositionsTable } from "@/components/trading/PositionsTable";
import { CollateralPanel } from "@/components/trading/CollateralPanel";
import { Stat } from "@/components/common/Stat";

export default function PortfolioPage() {
  const { data } = usePositions();

  const stats = useMemo(() => {
    const pnl = data?.reduce((sum, pos) => sum + pos.pnl, 0) ?? 0;
    const marginUsed =
      data?.reduce((sum, pos) => sum + pos.size * pos.entryPrice / pos.leverage, 0) ?? 0;
    return [
      { label: "Net Equity", value: 120_500, format: "usd" },
      { label: "Margin Used", value: marginUsed, format: "usd" },
      { label: "Unrealized PnL", value: pnl, format: "usd" }
    ];
  }, [data]);

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">Portfolio</p>
        <h1 className="text-2xl font-semibold">Balances & exposure</h1>
      </header>
      <div className="grid gap-4 md:grid-cols-3">
        {stats.map((stat) => (
          <Stat key={stat.label} label={stat.label} value={stat.value} format={stat.format as "usd"} />
        ))}
      </div>
      <PositionsTable positions={data} />
      <CollateralPanel balance={420.5} />
    </div>
  );
}
