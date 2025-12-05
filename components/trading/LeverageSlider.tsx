"use client";

import { Slider } from "@/components/ui/slider";

interface LeverageSliderProps {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
}

export function LeverageSlider({ value, onChange, min = 1, max = 5 }: LeverageSliderProps) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>Leverage</span>
        <span className="font-semibold text-foreground">{value.toFixed(1)}×</span>
      </div>
      <Slider
        value={[value]}
        min={min}
        max={max}
        step={0.5}
        onValueChange={([next]) => onChange(next)}
      />
      <div className="flex justify-between text-[10px] uppercase text-muted-foreground">
        <span>{min.toFixed(0)}×</span>
        <span>{max.toFixed(0)}×</span>
      </div>
    </div>
  );
}
