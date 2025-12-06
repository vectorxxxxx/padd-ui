"use client";

import EmbeddedChart from "./EmbeddedChart";

export interface ChartProps extends Record<string, any> {
    mint?: string;
    symbol?: string;
    height?: number;
    marketCap?: number | null;
}

export function Chart({ mint, height, ...rest }: ChartProps) {
    // If callers pass `symbol` (common in the app) but not `mint`, forward
    // `symbol` as `mint` so EmbeddedChart has the right identifier to fetch.
    const resolvedMint = mint ?? (rest as any).symbol ?? (rest as any).token ?? (rest as any).coin ?? undefined;
    return <EmbeddedChart mint={resolvedMint} height={height} {...rest} />;
}

export default Chart;
