"use client";

import { cn } from "@/lib/utils";

interface SegmentedTabsProps {
  options: Array<{ label: string; value: string }>;
  value: string;
  onChange: (value: string) => void;
  className?: string;
  dense?: boolean;
}

export function SegmentedTabs({ options, value, onChange, className, dense }: SegmentedTabsProps) {
  return (
    <div
      className={cn(
        "inline-flex rounded-full border border-border/70 bg-panel/60 p-1 text-xs font-medium",
        className
      )}
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            className={cn(
              "rounded-full px-3 py-1 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              active
                ? "bg-primary/20 text-primary-foreground shadow-inner"
                : "text-muted-foreground hover:text-foreground"
            )}
            style={{ minHeight: dense ? 28 : 32 }}
            onClick={() => onChange(option.value)}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
