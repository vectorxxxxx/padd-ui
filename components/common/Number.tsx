"use client";

import { cn } from "@/lib/utils";
import { formatPercent, formatUSD, formatNumber, formatFunding } from "@/lib/format";

interface NumberProps {
  value: number;
  format?: "usd" | "number" | "percent" | "funding";
  compact?: boolean;
  className?: string;
  bold?: boolean;
  emphasizeSign?: boolean;
}

export function Number({
  value,
  format = "number",
  compact,
  className,
  bold,
  emphasizeSign
}: NumberProps) {
  const formatted =
    format === "usd"
      ? formatUSD(value, { compact })
      : format === "percent"
        ? formatPercent(value)
        : format === "funding"
          ? formatFunding(value)
          : formatNumber(value);

  const directional = emphasizeSign ? (value > 0 ? "text-success-foreground" : value < 0 ? "text-danger-foreground" : "text-muted-foreground") : undefined;

  return (
    <span className={cn("tabular-nums tracking-tight", directional, bold && "font-semibold", className)}>
      {formatted}
    </span>
  );
}
