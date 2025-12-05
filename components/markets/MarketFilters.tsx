"use client";


import { Button } from "@/components/ui/button";
import type { Density } from "@/lib/types";

const filters = [
  { label: "On Curve", value: "pump" },
  { label: "Live", value: "live" }
];

interface MarketFiltersProps {
  search: string;
  onSearch: (value: string) => void;
  filter: string;
  onFilter: (value: string) => void;
  density: Density;
  onDensity: (density: Density) => void;
}

export function MarketFilters({ search, onSearch, filter, onFilter, density, onDensity }: MarketFiltersProps) {
  return (
    <div className="w-full">
      <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-panel/60 p-4">
        <div className="flex flex-wrap gap-2">
          {filters.map((item) => (
            <Button
              key={item.value}
              variant={filter === item.value ? "default" : "outline"}
              size="sm"
              onClick={() => onFilter(item.value)}
            >
              {item.label}
            </Button>
          ))}
        </div>

        <div className="ml-auto" />
      </div>
    </div>
  );
}
