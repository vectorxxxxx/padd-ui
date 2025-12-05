"use client";

import {
  CandlestickSeries,
  createChart,
  type IChartApi,
  type ISeriesApi,
  type UTCTimestamp
} from "lightweight-charts";
import { useEffect, useMemo, useRef, useState } from "react";

import { SegmentedTabs } from "@/components/common/SegmentedTabs";
import { themeTokens } from "@/lib/theme";

// Resolve CSS variables to computed color strings for canvas usage.
const _cssColorCache = new Map<string, string>();
function resolveCssColor(value: string, fallback = "") {
  if (typeof document === "undefined") return fallback;
  // If value looks like a CSS var reference, use it directly; otherwise, return value.
  const asVar = value.startsWith("--") ? `var(${value})` : value;
  if (_cssColorCache.has(asVar)) return _cssColorCache.get(asVar) as string;
  const el = document.createElement("span");
  el.style.position = "absolute";
  el.style.left = "-9999px";
  el.style.color = asVar;
  document.body.appendChild(el);
  const resolved = getComputedStyle(el).color || fallback;
  document.body.removeChild(el);
  _cssColorCache.set(asVar, resolved);
  return resolved;
}

type Candle = {
  time: UTCTimestamp;
  open: number;
  high: number;
  low: number;
  close: number;
};

const intervals = [
  { label: "1m", value: "1m" },
  { label: "5m", value: "5m" },
  { label: "15m", value: "15m" },
  { label: "1h", value: "1h" },
  { label: "4h", value: "4h" },
  { label: "1d", value: "1d" }
];

interface TVChartProps {
  symbol: string;
  height?: number;
}

export function TVChart({ symbol, height = 420 }: TVChartProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const seriesRef = useRef<ISeriesApi<"Candlestick"> | null>(null);
  const [interval, setInterval] = useState(intervals[2].value);

  const candles = useMockCandles(symbol, interval);

  useEffect(() => {
    if (!containerRef.current) return;
    const chart = createChart(containerRef.current, {
      layout: {
        background: { color: resolveCssColor(themeTokens.brand.background, "var(--color-black)") },
        textColor: resolveCssColor("--muted-foreground", "var(--color-gray-400)"),
        fontFamily: themeTokens.typography.family
      },
      grid: {
        vertLines: { color: resolveCssColor("hsl(var(--padd-chart-grid))", "var(--color-black)") },
        horzLines: { color: resolveCssColor("hsl(var(--padd-chart-grid))", "var(--color-black)") }
      },
      crosshair: {
        vertLine: { color: resolveCssColor("hsl(var(--padd-primary))", "hsl(var(--padd-primary))"), width: 1, labelBackgroundColor: resolveCssColor("hsl(var(--padd-primary))", "hsl(var(--padd-primary))") },
        horzLine: { color: resolveCssColor("hsl(var(--padd-primary))", "hsl(var(--padd-primary))"), width: 1, labelBackgroundColor: resolveCssColor("hsl(var(--padd-primary))", "hsl(var(--padd-primary))") }
      },
      width: containerRef.current.clientWidth,
      height
    });
    const series = chart.addSeries(CandlestickSeries, {
      upColor: resolveCssColor("hsl(var(--padd-success))", "hsl(var(--padd-success))"),
      downColor: resolveCssColor("hsl(var(--padd-danger))", "hsl(var(--padd-danger))"),
      wickUpColor: resolveCssColor("hsl(var(--padd-success))", "hsl(var(--padd-success))"),
      wickDownColor: resolveCssColor("hsl(var(--padd-danger))", "hsl(var(--padd-danger))"),
      borderVisible: false
    });
    seriesRef.current = series;
    chartRef.current = chart;

    const resizeObserver = new ResizeObserver(() => {
      if (!containerRef.current) return;
      chart.applyOptions({ width: containerRef.current.clientWidth });
    });
    resizeObserver.observe(containerRef.current);

    return () => {
      resizeObserver.disconnect();
      chart.remove();
      chartRef.current = null;
      seriesRef.current = null;
    };
  }, [height, symbol]);

  useEffect(() => {
    if (seriesRef.current) {
      seriesRef.current.setData(candles);
      chartRef.current?.timeScale().fitContent();
    }
  }, [candles]);

  return (
    <div className="rounded-2xl border border-border/60 bg-panel/60 p-4">
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold tracking-tight text-muted-foreground">{symbol}</p>
        <SegmentedTabs options={intervals} value={interval} onChange={setInterval} dense />
      </div>
      <div ref={containerRef} className="mt-3 w-full" style={{ height }} />
    </div>
  );
}

function useMockCandles(symbol: string, interval: string) {
  return useMemo<Candle[]>(() => {
    const now = Math.floor(Date.now() / 1000);
    const points = 120;
    const intervalSeconds = getIntervalSeconds(interval);
    let price = 100 + symbol.length * 8;

    return Array.from({ length: points }).map((_, idx) => {
      const base = price + Math.sin(idx / 5) * 3;
      const open = base + (Math.random() - 0.5) * 1.2;
      const close = open + (Math.random() - 0.5) * 1.5;
      const high = Math.max(open, close) + Math.random() * 1.5;
      const low = Math.min(open, close) - Math.random() * 1.5;
      price = close;
      return {
        time: (now - (points - idx) * intervalSeconds) as UTCTimestamp,
        open,
        close,
        high,
        low
      };
    });
  }, [interval, symbol]);
}

function getIntervalSeconds(interval: string) {
  switch (interval) {
    case "1m":
      return 60;
    case "5m":
      return 300;
    case "15m":
      return 900;
    case "1h":
      return 3600;
    case "4h":
      return 14_400;
    case "1d":
      return 86_400;
    default:
      return 900;
  }
}
