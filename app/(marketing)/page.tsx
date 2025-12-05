import { ArrowRight, ShieldCheck, Sparkles, Zap } from "lucide-react";
import Link from "next/link";

import { Stat } from "@/components/common/Stat";
import Footer from "@/components/layout/Footer";
import { TVChart } from "@/components/trading/TVChart";
import { MOCK_MARKETS } from "@/lib/constants";

const features = [
  { title: "Per-token vaults", description: "Creator-grade vault tooling, guard rails, and native fee accrual." },
  { title: "SOL-backed margin", description: "Unified collateral with deterministic liquidations and IMR tuning." },
  { title: "Jupiter routing", description: "Every fill hits best route liquidity across Solana DEX venues." },
  { title: "On-chain risk", description: "Transparent risk engine with warm failovers and keeper quorum." }
];

export default function LandingPage() {
  const stats = [
    { label: "24h Volume", value: MOCK_MARKETS.reduce((sum, market) => sum + market.volume24h, 0), format: "usd" },
    { label: "Open Interest", value: MOCK_MARKETS.reduce((sum, market) => sum + market.openInterest, 0), format: "usd" },
    { label: "Markets Live", value: MOCK_MARKETS.length, format: "number" },
    { label: "24h Liquidations", value: 1_230_000, format: "usd" }
  ];

  return (
    <div className="space-y-16 bg-background px-4 pb-20 pt-12 md:px-10">
      <section className="relative grid gap-10 lg:grid-cols-2">
        <div className="space-y-8">
          <div className="inline-flex items-center gap-2 rounded-full border border-border/50 px-4 py-1 text-xs uppercase tracking-[0.3em] text-muted-foreground">
            <Sparkles className="h-4 w-4 text-primary" />
            Perps on Solana
          </div>
          <div className="space-y-4">
            <h1 className="text-4xl font-semibold leading-tight tracking-tight text-foreground md:text-6xl">
              SOL-collateralized perps with Bybit-grade polish.
            </h1>
            <p className="text-lg text-muted-foreground md:text-xl">
              PADD blends institutional UX with on-chain risk rails. Launch per-token vaults, route via Jupiter, and trade with deterministic liquidations.
            </p>
          </div>
          <div className="flex flex-wrap gap-4">
            <Link
              href="/markets"
              className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 font-semibold text-background shadow-glow"
            >
              Launch App <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/fees"
              className="inline-flex items-center gap-2 rounded-full border border-border/80 px-6 py-3 font-semibold text-muted-foreground hover:text-foreground"
            >
              View Fees
            </Link>
          </div>
        </div>
        <div className="glass-panel relative rounded-3xl border border-border/60 p-3">
          <div className="absolute inset-0 -z-10 rounded-3xl bg-grid-fade opacity-70" />
          <TVChart symbol="SOL-PERP" height={420} />
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-4">
        {stats.map((stat) => (
          <Stat key={stat.label} label={stat.label} value={stat.value} format={stat.format as "usd" | "number"} compact />
        ))}
      </section>

      <section className="rounded-3xl border border-border/60 bg-panel/60 p-8">
        <div className="flex items-center gap-3 text-xs uppercase tracking-[0.3em] text-muted-foreground">
          <ShieldCheck className="h-4 w-4" />
          Protocol Highlights
        </div>
        <div className="mt-6 grid gap-6 md:grid-cols-2">
          {features.map((feature) => (
            <div key={feature.title} className="rounded-2xl border border-border/50 bg-background/40 p-6">
              <h3 className="text-lg font-semibold text-foreground">{feature.title}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{feature.description}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="grid gap-6 rounded-3xl border border-border/60 bg-panel/60 p-8 md:grid-cols-3">
        {["SOL-backed margin", "Command palette", "Compact tables"].map((item) => (
          <div key={item} className="rounded-2xl border border-border/50 bg-background/40 p-6">
            <Zap className="h-5 w-5 text-primary" />
            <h4 className="mt-4 text-lg font-semibold">{item}</h4>
            <p className="mt-2 text-sm text-muted-foreground">
              Optimized for keyboard-first trading with deterministic latency budgets.
            </p>
          </div>
        ))}
      </section>

      <Footer />
    </div>
  );
}
