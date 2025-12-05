import type {
  Announcement,
  FeeTier,
  FundingSnapshot,
  LeaderboardEntry,
  Market,
  Position,
  StatusMetric,
  Vault
} from "@/lib/types";

export const DEFAULT_SYMBOL = process.env.NEXT_PUBLIC_DEFAULT_SYMBOL ?? "BONK";

export const MOCK_MARKETS: Market[] = [
  {
    symbol: "SOL-PERP",
    name: "Solana Perpetual",
    price: 168.25,
    change24h: 3.2,
    volume24h: 184_500_000,
    openInterest: 92_300_000,
    fundingRate: 0.015,
    nextFunding: "2024-05-05T04:00:00Z",
    utilization: 0.72,
    isTrending: true,
    status: "live",
    baseAssetLogo: "/assets/sol.svg"
  },
  {
    symbol: "BONK-PERP",
    name: "BONK Perpetual",
    price: 0.0000294,
    change24h: -1.2,
    volume24h: 64_500_000,
    openInterest: 21_300_000,
    fundingRate: -0.004,
    nextFunding: "2024-05-05T04:00:00Z",
    utilization: 0.54,
    isTrending: true,
    status: "live",
    baseAssetLogo: "/assets/bonk.svg"
  },
  {
    symbol: "WIF-PERP",
    name: "dogwifhat Perpetual",
    price: 3.42,
    change24h: 6.1,
    volume24h: 92_000_000,
    openInterest: 45_700_000,
    fundingRate: 0.021,
    nextFunding: "2024-05-05T04:00:00Z",
    utilization: 0.87,
    status: "live"
  },
  {
    symbol: "PYTH-PERP",
    name: "PYTH Perpetual",
    price: 0.51,
    change24h: 0.8,
    volume24h: 12_000_000,
    openInterest: 5_700_000,
    fundingRate: 0.002,
    nextFunding: "2024-05-05T04:00:00Z",
    utilization: 0.31,
    isNew: true,
    status: "live"
  },
  {
    symbol: "JUP-PERP",
    name: "Jupiter Perpetual",
    price: 1.12,
    change24h: -2.4,
    volume24h: 18_400_000,
    openInterest: 11_200_000,
    fundingRate: -0.008,
    nextFunding: "2024-05-05T04:00:00Z",
    utilization: 0.42,
    status: "post-only"
  }
];

export const MOCK_POSITIONS: Position[] = [
  {
    id: "pos-1",
    symbol: "SOL-PERP",
    size: 24.5,
    side: "long",
    entryPrice: 154.12,
    markPrice: 168.25,
    leverage: 4,
    pnl: 3450,
    pnlPct: 0.18,
    liquidationPrice: 132.4,
    maintenanceMargin: 0.08,
    isCross: true
  },
  {
    id: "pos-2",
    symbol: "WIF-PERP",
    size: 8_500,
    side: "short",
    entryPrice: 3.78,
    markPrice: 3.42,
    leverage: 3,
    pnl: 3_060,
    pnlPct: 0.12,
    liquidationPrice: 4.52,
    maintenanceMargin: 0.05,
    isCross: false
  }
];

export const MOCK_VAULTS: Vault[] = [
  {
    id: "vault-sol",
    symbol: "SOL",
    name: "SOL Risk-Net",
    tvl: 42_000,
    utilization: 0.63,
    apr: 0.28,
    status: "open",
    creator: "So11111111111111111111111111111111111111112",
    guardRails: ["Max drawdown 20%", "Keeper quorum >= 3"]
  },
  {
    id: "vault-bonk",
    symbol: "BONK",
    name: "BONK Creator Pod",
    tvl: 12_400,
    utilization: 0.81,
    apr: 0.42,
    status: "guarded",
    creator: "FoqkHZZ111111111111111111111111111111111111",
    guardRails: ["Auto-halt at 90% util", "Dual-sig withdrawals"]
  }
];

export const MOCK_LEADERBOARD: LeaderboardEntry[] = [
  {
    rank: 1,
    handle: "axon.orb",
    pnl: 425_000,
    roi: 0.62,
    winRate: 0.71,
    range: "7d",
    sparkline: [1, 3, 5, 4, 6, 9, 12, 11, 14]
  },
  {
    rank: 2,
    handle: "zeno.sol",
    pnl: 298_000,
    roi: 0.31,
    winRate: 0.64,
    range: "7d",
    sparkline: [0, 1, 4, 8, 6, 10, 13, 12, 14]
  },
  {
    rank: 3,
    handle: "magi.perp",
    pnl: 188_000,
    roi: 0.28,
    winRate: 0.58,
    range: "7d",
    sparkline: [0, 2, 3, 3, 5, 4, 6, 8, 9]
  }
];

export const MOCK_FUNDING: FundingSnapshot[] = MOCK_MARKETS.map((market) => ({
  symbol: market.symbol,
  rate: market.fundingRate,
  nextRate: market.fundingRate * 0.8,
  nextEta: Date.now() + 1000 * 60 * 60,
  history: Array.from({ length: 8 }).map((_, idx) => ({
    timestamp: Date.now() - idx * 60 * 60 * 1000,
    rate: market.fundingRate + (Math.random() - 0.5) * 0.01
  }))
}));

export const MOCK_ANNOUNCEMENTS: Announcement[] = [
  {
    id: "1",
    title: "WIF Perps Live",
    tag: "Listing",
    publishAt: "2024-05-02T12:00:00Z",
    summary: "dogwifhat perps are now available with SOL-backed margin.",
    body: "Creators can now deploy per-token vaults using on-chain guard rails. Liquidity incentives go live next week."
  },
  {
    id: "2",
    title: "Risk Engine Upgrade",
    tag: "System",
    publishAt: "2024-05-01T18:00:00Z",
    summary: "Cross-margin IMR adjustments and new keeper failovers.",
    body: "We have rolled out deterministic liquidations with slippage aware routing via Jupiter."
  }
];

export const MOCK_FEES: FeeTier[] = [
  { tier: "Standard", requirement: "0 - 5K PADD Score", maker: 0.000, taker: 0.0005, liquidationFee: 0.015, bonus: 0 },
  { tier: "Pro", requirement: "5K - 25K PADD Score", maker: -0.0005, taker: 0.00035, liquidationFee: 0.01, bonus: 0.0005 },
  { tier: "Creator", requirement: "Vault creators", maker: -0.001, taker: 0.00025, liquidationFee: 0.008, bonus: 0.001 }
];

export const MOCK_STATUS: StatusMetric[] = [
  {
    system: "Matching Engine",
    status: "operational",
    uptime: Array.from({ length: 24 }, () => 1)
  },
  {
    system: "Indexer",
    status: "degraded",
    uptime: Array.from({ length: 24 }, () => Math.random() > 0.1 ? 1 : 0.5)
  },
  {
    system: "Oracle Mesh",
    status: "operational",
    uptime: Array.from({ length: 24 }, () => 1)
  }
];
