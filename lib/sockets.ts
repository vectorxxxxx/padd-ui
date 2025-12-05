import type { MarketTicker, OrderbookLevel, Trade } from "@/lib/types";
import { MOCK_MARKETS } from "@/lib/constants";

type Unsubscribe = () => void;
type Listener<T> = (payload: T) => void;

const jitter = (value: number, variance = 0.002) => value * (1 + (Math.random() - 0.5) * variance);

export function streamTicker(symbol: string, listener: Listener<MarketTicker>): Unsubscribe {
  const market = MOCK_MARKETS.find((m) => m.symbol === symbol) ?? MOCK_MARKETS[0];
  const interval = setInterval(() => {
    const price = jitter(market.price, 0.004);
    listener({
      symbol,
      price,
      change24h: market.change24h + (Math.random() - 0.5) * 0.01,
      indexPrice: price * 0.998,
      fairPrice: price * 1.001,
      openInterest: jitter(market.openInterest, 0.01),
      fundingRate: jitter(market.fundingRate, 0.05),
      fundingETA: Date.now() + 1000 * 60 * 30
    });
  }, 3_000);

  return () => clearInterval(interval);
}

export function streamTrades(symbol: string, listener: Listener<Trade>): Unsubscribe {
  const market = MOCK_MARKETS.find((m) => m.symbol === symbol) ?? MOCK_MARKETS[0];
  const interval = setInterval(() => {
    listener({
      id: `${symbol}-${Date.now()}`,
      symbol,
      price: jitter(market.price, 0.008),
      size: Number((Math.random() * 8).toFixed(3)),
      side: Math.random() > 0.5 ? "buy" : "sell",
      timestamp: Date.now()
    });
  }, 1_500);

  return () => clearInterval(interval);
}

export function streamOrderbook(
  symbol: string,
  listener: Listener<{ bids: OrderbookLevel[]; asks: OrderbookLevel[] }>
): Unsubscribe {
  const market = MOCK_MARKETS.find((m) => m.symbol === symbol) ?? MOCK_MARKETS[0];
  const interval = setInterval(() => {
    const mid = jitter(market.price, 0.003);
    const levels = 16;
    const bids: OrderbookLevel[] = [];
    const asks: OrderbookLevel[] = [];
    let bidCumulative = 0;
    let askCumulative = 0;

    for (let i = 1; i <= levels; i++) {
      const bidSize = Number((Math.random() * 10).toFixed(2));
      const askSize = Number((Math.random() * 10).toFixed(2));
      bidCumulative += bidSize;
      askCumulative += askSize;
      bids.push({
        price: Number((mid * (1 - i * 0.001)).toFixed(4)),
        size: bidSize,
        cumulative: Number(bidCumulative.toFixed(2)),
        side: "buy"
      });
      asks.push({
        price: Number((mid * (1 + i * 0.001)).toFixed(4)),
        size: askSize,
        cumulative: Number(askCumulative.toFixed(2)),
        side: "sell"
      });
    }

    listener({ bids, asks });
  }, 2_400);

  return () => clearInterval(interval);
}
