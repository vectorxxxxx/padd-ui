export type MarketStatus = "live" | "paused" | "post-only";

export interface Market {
  symbol: string;
  name: string;
  price: number;
  change24h: number;
  volume24h: number;
  openInterest: number;
  fundingRate: number;
  nextFunding: string;
  utilization: number;
  isTrending?: boolean;
  isNew?: boolean;
  status: MarketStatus;
  baseAssetLogo?: string;
}

export interface MarketTicker {
  symbol: string;
  price: number;
  change24h: number;
  indexPrice: number;
  fairPrice: number;
  openInterest: number;
  fundingRate: number;
  fundingETA: number;
}

export type Side = "buy" | "sell";

export interface OrderbookLevel {
  price: number;
  size: number;
  cumulative: number;
  side: Side;
}

export interface OrderbookSnapshot {
  bids: OrderbookLevel[];
  asks: OrderbookLevel[];
}

export interface Trade {
  id: string;
  symbol: string;
  price: number;
  size: number;
  side: Side;
  timestamp: number;
}

export interface Position {
  id: string;
  symbol: string;
  size: number;
  side: "long" | "short";
  entryPrice: number;
  markPrice: number;
  leverage: number;
  pnl: number;
  pnlPct: number;
  liquidationPrice: number;
  maintenanceMargin: number;
  isCross: boolean;
}

export interface Vault {
  id: string;
  symbol: string;
  name: string;
  tvl: number;
  utilization: number;
  apr: number;
  status: "open" | "guarded" | "paused";
  creator: string;
  guardRails: (GuardRails | string)[];
}

export interface GuardRails {
  utilizationUpperPct?: number; // value between 0 and 1 (e.g. 0.9 = 90%)
  utilizationLowerPct?: number; // value between 0 and 1 (e.g. 0.8 = 80%)
  haltOnUpper?: boolean; // when true, halt actions if utilization >= utilizationUpperPct
  haltOnLower?: boolean; // when true, halt actions if utilization <= utilizationLowerPct
  // additional guards can be added later (e.g., maxDeposit, minDeposit)
}

export interface Padd {
  id: string;
  creator: string; // user id / address of the padd creator
  tokenMint: string; // token mint address that this padd is attached to
  initialAmount: number; // amount deposited at creation
  tvl: number; // current total value locked
  utilization: number; // current utilization ratio 0..1
  status: "open" | "guarded" | "paused" | "initialized";
  guardRails: GuardRails;
  createdAt: string; // ISO timestamp
  updatedAt?: string; // ISO timestamp
}

export interface LeaderboardEntry {
  rank: number;
  handle: string;
  pnl: number;
  roi: number;
  winRate: number;
  range: "24h" | "7d" | "30d";
  sparkline: number[];
}

export interface FundingSnapshot {
  symbol: string;
  rate: number;
  nextRate: number;
  nextEta: number;
  history: Array<{ timestamp: number; rate: number }>;
}

export interface Announcement {
  id: string;
  title: string;
  tag: "System" | "Listing" | "Upgrade";
  publishAt: string;
  summary: string;
  body: string;
}

export interface FeeTier {
  tier: string;
  requirement: string;
  maker: number;
  taker: number;
  liquidationFee: number;
  bonus: number;
}

export interface ReferralStats {
  code: string;
  referrals: number;
  volume: number;
  earnings: number;
}

export interface StatusMetric {
  system: string;
  status: "operational" | "degraded" | "outage" | "maintenance";
  uptime: number[];
}

export interface ApiKey {
  id: string;
  label: string;
  scope: "read" | "trade" | "withdraw";
  createdAt: string;
  lastUsed?: string;
}

export interface Order {
  id: string;
  symbol: string;
  side: "long" | "short";
  type: "market" | "limit";
  price?: number;
  size: number;
  filled: number;
  status: "open" | "filled" | "cancelled";
  placedAt: string;
}

export interface WalletState {
  connected: boolean;
  address?: string;
  balance: number;
}

export type Density = "comfortable" | "compact";
