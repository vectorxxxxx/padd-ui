import {
  MOCK_ANNOUNCEMENTS,
  MOCK_FEES,
  MOCK_FUNDING,
  MOCK_LEADERBOARD,
  MOCK_MARKETS,
  MOCK_POSITIONS,
  MOCK_STATUS,
  MOCK_VAULTS
} from "@/lib/constants";
import type {
  Announcement,
  FeeTier,
  FundingSnapshot,
  LeaderboardEntry,
  Market,
  MarketTicker,
  Order,
  OrderbookLevel,
  OrderbookSnapshot,
  Position,
  StatusMetric,
  Trade,
  Vault
} from "@/lib/types";

const sleep = (ms = 220) => new Promise((resolve) => setTimeout(resolve, ms));

function buildOrderbook(symbol: string) {
  const market = MOCK_MARKETS.find((m) => m.symbol === symbol) ?? MOCK_MARKETS[0];
  const mid = market.price;
  const levels = 24;
  const bids: OrderbookLevel[] = [];
  const asks: OrderbookLevel[] = [];
  let cumulativeBid = 0;
  let cumulativeAsk = 0;

  for (let i = 1; i <= levels; i++) {
    const bidSize = Number((Math.random() * 15).toFixed(2));
    const askSize = Number((Math.random() * 15).toFixed(2));
    cumulativeBid += bidSize;
    cumulativeAsk += askSize;
    bids.push({
      price: Number((mid * (1 - i * 0.0008)).toFixed(4)),
      size: bidSize,
      cumulative: Number(cumulativeBid.toFixed(2)),
      side: "buy"
    });
    asks.push({
      price: Number((mid * (1 + i * 0.0008)).toFixed(4)),
      size: askSize,
      cumulative: Number(cumulativeAsk.toFixed(2)),
      side: "sell"
    });
  }

  return { bids, asks };
}

function buildTrades(symbol: string): Trade[] {
  const market = MOCK_MARKETS.find((m) => m.symbol === symbol) ?? MOCK_MARKETS[0];
  return Array.from({ length: 30 }).map((_, idx) => {
    const side = Math.random() > 0.5 ? "buy" : "sell";
    const jitter = (Math.random() - 0.5) * 0.002;
    return {
      id: `${symbol}-trade-${idx}`,
      symbol,
      price: Number((market.price * (1 + jitter)).toFixed(4)),
      size: Number((Math.random() * 25).toFixed(3)),
      side,
      timestamp: Date.now() - idx * 1000 * 12
    };
  });
}

export async function fetchMarkets(): Promise<Market[]> {
  await sleep();
  return MOCK_MARKETS;
}

export async function fetchTicker(symbol: string): Promise<MarketTicker> {
  await sleep(120);
  const market = MOCK_MARKETS.find((m) => m.symbol === symbol) ?? MOCK_MARKETS[0];
  return {
    symbol: market.symbol,
    price: market.price,
    change24h: market.change24h,
    indexPrice: market.price * 0.998,
    fairPrice: market.price * 1.001,
    openInterest: market.openInterest,
    fundingRate: market.fundingRate,
    fundingETA: Date.now() + 1000 * 60 * 45
  };
}

export async function fetchOrderbook(symbol: string): Promise<OrderbookSnapshot> {
  await sleep(80);
  return buildOrderbook(symbol);
}

export async function fetchTrades(symbol: string): Promise<Trade[]> {
  await sleep(90);
  return buildTrades(symbol);
}

export async function fetchPositions(): Promise<Position[]> {
  await sleep(140);
  return MOCK_POSITIONS;
}

export async function fetchVaults(): Promise<Vault[]> {
  await sleep(150);
  // client-side: call server API which centralizes mapping logic and supports SSR
  if (typeof window === "undefined") return MOCK_VAULTS;

  try {
    const res = await fetch("/api/engine/vaults/list");
    if (!res.ok) throw new Error(`vaults list api ${res.status}`);
    const json = await res.json();
    if (json?.vaults && Array.isArray(json.vaults)) return json.vaults as Vault[];
    return MOCK_VAULTS;
  } catch (err) {
    console.error("fetchVaults error", err);
    return MOCK_VAULTS;
  }
}

export async function fetchLeaderboard(): Promise<LeaderboardEntry[]> {
  await sleep(200);
  return MOCK_LEADERBOARD;
}

export async function fetchFunding(): Promise<FundingSnapshot[]> {
  await sleep(140);
  return MOCK_FUNDING;
}

export async function fetchAnnouncements(): Promise<Announcement[]> {
  await sleep(130);
  return MOCK_ANNOUNCEMENTS;
}

export async function fetchFees(): Promise<FeeTier[]> {
  await sleep(100);
  return MOCK_FEES;
}

export async function fetchSystemStatus(): Promise<StatusMetric[]> {
  await sleep(100);
  return MOCK_STATUS;
}

export async function fetchOrders(): Promise<Order[]> {
  await sleep(120);
  return [];
}

// TODO: Wire these mocks to the real PADD SDK client living in /sdk.
