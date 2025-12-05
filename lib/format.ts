import { format as d3Format } from "d3-format";
import dayjs from "dayjs";
import relativeTime from "dayjs/plugin/relativeTime";

dayjs.extend(relativeTime);

const compactCurrency = d3Format("$.3s");
const preciseCurrency = d3Format("$.4~f");
const decimalFormat = d3Format(",.2f");

export function formatUSD(value: number, { compact = false }: { compact?: boolean } = {}) {
  if (!Number.isFinite(value)) return "$0";
  if (compact && Math.abs(value) >= 1000) {
    return compactCurrency(value).replace("G", "B");
  }
  return preciseCurrency(value);
}

export function formatNumber(value: number, digits = 2) {
  if (!Number.isFinite(value)) return "0";
  const formatter = d3Format(`,.${digits}f`);
  return formatter(value);
}

export function formatPercent(value: number, digits = 2) {
  if (!Number.isFinite(value)) return "0%";
  return `${value >= 0 ? "+" : ""}${formatNumber(value * 100, digits)}%`;
}

export function formatFunding(value: number) {
  if (!Number.isFinite(value)) return "0.000%";
  return `${(value * 100).toFixed(3)}%`;
}

export function formatCountdown(timestamp: number) {
  const diff = dayjs(timestamp).diff(dayjs(), "second");
  if (diff <= 0) return "Now";
  const minutes = Math.floor(diff / 60);
  const seconds = diff % 60;
  return `${minutes}m ${seconds}s`;
}

export function formatTimestamp(timestamp: number | string) {
  return dayjs(timestamp).format("HH:mm:ss");
}

export function formatLocalized(value: number, options?: Intl.NumberFormatOptions) {
  return new Intl.NumberFormat("en-US", options).format(value);
}

export function formatSparkline(values: number[]) {
  const min = Math.min(...values);
  const max = Math.max(...values);
  return values.map((value) => (value - min) / (max - min + 0.00001));
}
