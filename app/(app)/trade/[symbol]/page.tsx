"use client";
import React from "react";

import { CollateralPanel } from "@/components/trading/CollateralPanel";
import { DepthChart } from "@/components/trading/DepthChart";
import { MarketHeader } from "@/components/trading/MarketHeader";
import { Orderbook } from "@/components/trading/Orderbook";
import { OrderForm } from "@/components/trading/OrderForm";
import { PositionsTable } from "@/components/trading/PositionsTable";
import { TradesTape } from "@/components/trading/TradesTape";
import { TVChart } from "@/components/trading/TVChart";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useOrderbook } from "@/hooks/useOrderbook";
import { usePositions } from "@/hooks/usePositions";
import { useTicker } from "@/hooks/useTicker";
import { useTrades } from "@/hooks/useTrades";

interface TradePageProps {
  // params may be a Promise (when forwarded from server route handlers) or the resolved object
  params: Promise<{ symbol: string }> | { symbol: string };
}

export default function TradePage({ params }: TradePageProps) {
  // `params` may be a Promise in newer Next.js versions — unwrap with React.use()
  const resolvedParams = React.use(params as any) as { symbol: string };
  const symbol = decodeURIComponent(resolvedParams.symbol).toUpperCase();
  const ticker = useTicker(symbol);
  const orderbook = useOrderbook(symbol);
  const trades = useTrades(symbol);
  const positions = usePositions();

  return (
    <div className="space-y-6">
      <MarketHeader ticker={ticker.data} />
      <div className="grid gap-6 xl:grid-cols-[320px_minmax(0,1fr)_320px]">
        <div className="space-y-4">
          <Orderbook snapshot={orderbook.data} />
          <TradesTape trades={trades.data} />
        </div>
        <div className="space-y-4">
          <TVChart symbol={symbol} />
          <DepthChart symbol={symbol} snapshot={orderbook.data} />
          <OrderForm symbol={symbol} />
        </div>
        <div className="space-y-4">
          <Tabs defaultValue="positions" className="rounded-2xl border border-border/60 bg-panel/60 p-4">
            <TabsList className="w-full">
              <TabsTrigger value="positions" className="flex-1">
                Positions
              </TabsTrigger>
              <TabsTrigger value="history" className="flex-1">
                History
              </TabsTrigger>
              <TabsTrigger value="collateral" className="flex-1">
                Collateral
              </TabsTrigger>
            </TabsList>
            <TabsContent value="positions" className="mt-4">
              <PositionsTable positions={positions.data} />
            </TabsContent>
            <TabsContent value="history" className="mt-4 text-sm text-muted-foreground">
              Order history wiring pending SDK.
            </TabsContent>
            <TabsContent value="collateral" className="mt-4">
              <CollateralPanel balance={420.5} />
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </div>
  );
}
