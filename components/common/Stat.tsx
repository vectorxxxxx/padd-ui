"use client";

import { Number } from "@/components/common/Number";
import { cn } from "@/lib/utils";

interface StatProps {
  label: string;
  value: number;
  format?: "usd" | "number" | "percent";
  change?: number;
  compact?: boolean;
  className?: string;
}

export function Stat({ label, value, format = "usd", change, compact, className }: StatProps) {
  return (
    <div className={cn("rounded-xl border border-border/50 bg-panel p-4", className)}>
      <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">{label}</p>
      <div className="mt-2 flex items-end gap-2">
        <Number value={value} format={format} compact={compact} bold className="text-lg" />
        {typeof change === "number" && (
          <Number value={change} format="percent" emphasizeSign className="text-xs" />
        )}
      </div>
    </div>
  );
}
