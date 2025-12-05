"use client";

import {
  AreaSeries,
  createChart,
  type AreaData,
  type IChartApi,
  type ISeriesApi,
  type Time
} from "lightweight-charts";
import { useEffect, useMemo, useRef } from "react";

import { themeTokens } from "@/lib/theme";
import type { OrderbookSnapshot } from "@/lib/types";

const _cssColorCache = new Map<string, string>();
function resolveCssColor(value: string, fallback = "") {
  if (typeof document === "undefined") return fallback;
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

interface DepthChartProps {
  symbol: string;
  snapshot?: OrderbookSnapshot;
  height?: number;
}

type DepthPoint = AreaData<Time>;

export function DepthChart({ symbol, snapshot, height = 260 }: DepthChartProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const bidSeriesRef = useRef<ISeriesApi<"Area"> | null>(null);
  const askSeriesRef = useRef<ISeriesApi<"Area"> | null>(null);

  const data = useMemo(() => buildDepth(snapshot), [snapshot]);

  useEffect(() => {
    if (!containerRef.current) return;

    const chart = createChart(containerRef.current, {
      layout: {
        background: { color: resolveCssColor(themeTokens.brand.background, "var(--color-black)") },
        textColor: resolveCssColor("--muted-foreground", "var(--color-gray-400)"),
        fontFamily: themeTokens.typography.family
      },
      leftPriceScale: { visible: false },
      rightPriceScale: { visible: true },
      grid: {
        vertLines: { color: resolveCssColor("hsl(var(--padd-chart-grid))", "var(--color-black)") },
        horzLines: { color: resolveCssColor("hsl(var(--padd-chart-grid))", "var(--color-black)") }
      },
      crosshair: { mode: 0 },
      width: containerRef.current.clientWidth,
      height
    });
    const bids = chart.addSeries(AreaSeries, {
      topColor: resolveCssColor("hsl(var(--padd-success) / 0.3)", "hsl(var(--padd-success))"),
      bottomColor: resolveCssColor("hsl(var(--padd-success) / 0.05)", "hsl(var(--padd-success))"),
      lineColor: resolveCssColor("hsl(var(--padd-success))", "hsl(var(--padd-success))"),
      lineWidth: 2
    });
    const asks = chart.addSeries(AreaSeries, {
      topColor: resolveCssColor("hsl(var(--padd-danger) / 0.3)", "hsl(var(--padd-danger))"),
      bottomColor: resolveCssColor("hsl(var(--padd-danger) / 0.05)", "hsl(var(--padd-danger))"),
      lineColor: resolveCssColor("hsl(var(--padd-danger))", "hsl(var(--padd-danger))"),
      lineWidth: 2
    });

    chartRef.current = chart;
    bidSeriesRef.current = bids;
    askSeriesRef.current = asks;

    const resizeObserver = new ResizeObserver(() => {
      if (!containerRef.current) return;
      chart.applyOptions({ width: containerRef.current.clientWidth });
    });
    resizeObserver.observe(containerRef.current);

    return () => {
      resizeObserver.disconnect();
      chart.remove();
      chartRef.current = null;
      bidSeriesRef.current = null;
      askSeriesRef.current = null;
    };
  }, [height, symbol]);

  useEffect(() => {
    if (!bidSeriesRef.current || !askSeriesRef.current) return;
    bidSeriesRef.current.setData(data.bids);
    askSeriesRef.current.setData(data.asks);
    chartRef.current?.timeScale().fitContent();
  }, [data]);

  return (
    <div className="rounded-2xl border border-border/60 bg-panel/60 p-4">
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold text-muted-foreground">Depth</p>
        <span className="text-xs text-muted-foreground">{symbol}</span>
      </div>
      <div ref={containerRef} className="mt-3" style={{ height }} />
    </div>
  );
}

function buildDepth(snapshot?: OrderbookSnapshot): { bids: DepthPoint[]; asks: DepthPoint[] } {
  if (!snapshot) return { bids: [], asks: [] };
  const priceToTime = (price: number): Time => Math.round(price * 1000) as Time;
  const bids: DepthPoint[] = snapshot.bids.map((level) => ({
    time: priceToTime(level.price),
    value: level.cumulative
  }));
  const asks: DepthPoint[] = snapshot.asks.map((level) => ({
    time: priceToTime(level.price),
    value: level.cumulative
  }));
  // lightweight-charts requires data to be ordered ascending by time.
  // Bids in the snapshot may be ordered descending by price, which would produce
  // descending times; sort both arrays by time ascending to guarantee the requirement.
  bids.sort((a, b) => (a.time as number) - (b.time as number));
  asks.sort((a, b) => (a.time as number) - (b.time as number));

  return { bids, asks };
}
