"use client";

import { Number } from "@/components/common/Number";
import { Button } from "@/components/ui/button";
import type { Position } from "@/lib/types";

interface PositionsTableProps {
  positions?: Position[];
}

export function PositionsTable({ positions = [] }: PositionsTableProps) {
  if (!positions.length) {
    return (
      <div className="rounded-2xl border border-dashed border-border/60 p-6 text-center text-sm text-muted-foreground">
        No open positions.
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-border/60">
      <div className="w-full overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-panel/70 text-xs uppercase tracking-[0.3em] text-muted-foreground sticky top-0 z-10">
            <tr>
              <th className="px-4 py-3 text-left">Symbol</th>
              <th className="px-4 py-3 text-right">Size</th>
              <th className="px-4 py-3 text-right">Entry</th>
              <th className="px-4 py-3 text-right">Mark</th>
              <th className="px-4 py-3 text-right">PnL</th>
              <th className="px-4 py-3 text-right">Liq</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/40 bg-panel/40">
            {positions.map((position) => (
              <tr key={position.id}>
                <td className="px-4 py-3 font-semibold text-foreground">{position.symbol}</td>
                <td className="px-4 py-3 text-right text-muted-foreground">{position.size.toFixed(2)}</td>
                <td className="px-4 py-3 text-right">
                  <Number value={position.entryPrice} format="usd" />
                </td>
                <td className="px-4 py-3 text-right">
                  <Number value={position.markPrice} format="usd" />
                </td>
                <td className="px-4 py-3 text-right">
                  <Number value={position.pnl} format="usd" emphasizeSign />
                </td>
                <td className="px-4 py-3 text-right">
                  <Number value={position.liquidationPrice} format="usd" />
                </td>
                <td className="px-4 py-3 text-right">
                  <div className="flex items-center justify-end gap-2">
                    <Button size="sm" variant="outline" className="border-success/40 text-success-foreground">
                      Reduce
                    </Button>
                    <Button size="sm" variant="outline" className="border-danger/40 text-danger-foreground">
                      Close
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
