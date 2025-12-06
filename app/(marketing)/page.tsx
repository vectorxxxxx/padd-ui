"use client";

import LandingPageLoginForm from "@/components/auth/landingpageloginform";
import { auth } from "@/src/lib/firebaseClient";
import { onAuthStateChanged } from "firebase/auth";
import { ArrowRight, ShieldCheck, Sparkles, Zap } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { Stat } from "@/components/common/Stat";
import EmbeddedChart from "@/components/trading/EmbeddedChart";
import { MOCK_MARKETS } from "@/lib/constants";

const features = [
  { title: "Per-token vaults", description: "Creator-grade vault tooling, guard rails, and native fee accrual." },
  { title: "SOL-backed margin", description: "Unified collateral with deterministic liquidations and IMR tuning." },
  { title: "Jupiter routing", description: "Every fill hits best route liquidity across Solana DEX venues." },
  { title: "On-chain risk", description: "Transparent risk engine with warm failovers and keeper quorum." }
];

export default function LandingPage() {
  const leftRef = useRef<HTMLDivElement | null>(null);
  const originalBtnRef = useRef<HTMLDivElement | null>(null);
  const [isScrolled, setIsScrolled] = useState(false);
  const [isAuth, setIsAuth] = useState(false);
  // Login panel is closed initially; clicking Login opens it on the right
  const [isLoginOpen, setIsLoginOpen] = useState(false);


  useEffect(() => {
    const leftEl = leftRef.current;
    if (!leftEl) return;

    // Debugging: log sizes and overflow so we can see whether the element is
    // present and actually scrollable in the browser console.
    try {
      // eslint-disable-next-line no-console
      console.log("[landing] leftEl clientHeight, scrollHeight:", leftEl.clientHeight, leftEl.scrollHeight);
      // eslint-disable-next-line no-console
      console.log("[landing] leftEl computed overflowY:", getComputedStyle(leftEl).overflowY);
    } catch (err) {
      // ignore
    }

    const shouldIgnoreTarget = (target: EventTarget | null) => {
      if (!(target instanceof Element)) return false;
      const el = target as Element;

      // Ignore common form controls so inputs still receive wheel events
      const tag = el.tagName;
      if (["INPUT", "TEXTAREA", "SELECT", "OPTION", "BUTTON"].includes(tag)) return true;

      // Allow opt-out on any element via the `no-wheel-forward` class (closest ancestor)
      if (el.closest && el.closest('.no-wheel-forward')) return true;

      return false;
    };

    const handler = (e: WheelEvent) => {
      try {
        const target = e.target;
        if (shouldIgnoreTarget(target)) return; // let native behavior occur

        // When the wheel happens on the left panel itself, allow native scrolling.
        // If needed in the future, we could manually forward deltas from other
        // parts of the page, but attaching the handler to the left element
        // ensures wheel gestures over the panel scroll it.
        // We don't call preventDefault here so the browser can perform native scroll.
      } catch (err) {
        // swallow errors
      }
    };

    // Attach the wheel handler directly to the left scroll element (non-capture)
    // so it only sees wheel events occurring over the panel.
    leftEl.addEventListener("wheel", handler, { passive: true });

    const onScroll = () => {
      // fallback: if the left column has scrolled some amount, show the fixed button
      setIsScrolled(leftEl.scrollTop > 24);
    };

    leftEl.addEventListener('scroll', onScroll);

    // IntersectionObserver: watch the original hero button inside the left column.
    const original = originalBtnRef.current;
    let observer: IntersectionObserver | null = null;
    if (original) {
      observer = new IntersectionObserver((entries) => {
        const e = entries[0];
        // when the original button is NOT intersecting the left scroll root, show fixed button
        setIsScrolled(!e.isIntersecting);
      }, { root: leftEl, threshold: 0.1 });
      observer.observe(original);
    }

    // initialize
    onScroll();

    // subscribe to firebase auth state to determine whether to show Launch App
    const unsubAuth = onAuthStateChanged(auth, (u) => setIsAuth(!!u));

    return () => {
      try {
        leftEl.removeEventListener("wheel", handler as EventListener);
      } catch (err) {
        // ignore
      }
      leftEl.removeEventListener('scroll', onScroll);
      if (observer) observer.disconnect();
      try { unsubAuth(); } catch (err) { /* ignore */ }
    };
  }, []);

  const stats = [
    { label: "24h Volume", value: MOCK_MARKETS.reduce((sum, market) => sum + market.volume24h, 0), format: "usd" },
    { label: "Open Interest", value: MOCK_MARKETS.reduce((sum, market) => sum + market.openInterest, 0), format: "usd" },
    { label: "Markets Live", value: MOCK_MARKETS.length, format: "number" },
    { label: "24h Liquidations", value: 1_230_000, format: "usd" }
  ];



  return (
    <div
      className="relative min-h-screen flex items-center px-4 py-12 md:px-10"
      style={{ backgroundImage: "url('/bg.jpg')", backgroundSize: 'cover', backgroundPosition: 'center' }}
    >
      <section className="w-full relative z-10">
        <div className="relative w-full bg-black/40 backdrop-blur-md rounded-2xl p-6">
          <div className="grid gap-10 lg:grid-cols-2 items-start">
            {/* Left: scrollable content (constrained height so this panel scrolls independently) */}
            <div className="relative">
              <div
                ref={leftRef}
                role="region"
                aria-label="Landing content"
                className="overflow-y-auto p-8 space-y-8 max-h-[60vh] hide-scrollbar-fully"
              >
                <div className="landing-section min-h-[60vh] flex flex-col justify-center space-y-4 max-w-2xl">
                  <div className="inline-flex items-center gap-2 px-4 py-1 text-xs uppercase tracking-[0.3em] text-muted-foreground">
                    <Sparkles className="h-4 w-4 text-primary" />
                    Perps on Solana
                  </div>

                  <h1 className="text-4xl font-semibold leading-tight tracking-tight text-foreground md:text-6xl">
                    SOL-collateralized perps with Bybit-grade polish.
                  </h1>
                  <p className="text-lg text-muted-foreground md:text-xl">
                    PADD blends institutional UX with on-chain risk rails. Launch per-token vaults, route via Jupiter, and trade with deterministic liquidations.
                  </p>
                  <div className="flex flex-wrap gap-4 mt-4">
                    <div ref={originalBtnRef}>
                      {isAuth ? (
                        <Link
                          href="/markets"
                          className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 font-semibold text-background shadow-glow"
                        >
                          Launch App
                          <ArrowRight className="h-4 w-4" />
                        </Link>
                      ) : (
                        <button
                          onClick={() => setIsLoginOpen(true)}
                          className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 font-semibold text-background shadow-glow"
                        >
                          Get Started
                        </button>
                      )}
                    </div>
                    <Link href="/fees" className="inline-flex items-center gap-2 rounded-full border border-border/80 px-6 py-3 font-semibold text-muted-foreground hover:text-foreground">
                      View Fees
                    </Link>
                  </div>
                </div>

                <div className="landing-section min-h-[60vh] flex items-center">
                  <div className="grid gap-4 md:grid-cols-4 w-full">
                    {stats.map((stat) => (
                      <Stat key={stat.label} label={stat.label} value={stat.value} format={stat.format as "usd" | "number"} compact />
                    ))}
                  </div>
                </div>

                <div className="landing-section min-h-[60vh] flex items-center">
                  <div className="p-6 w-full">
                    <div className="flex items-center gap-3 text-xs uppercase tracking-[0.3em] text-muted-foreground">
                      <ShieldCheck className="h-4 w-4" />
                      Protocol Highlights
                    </div>
                    <div className="mt-6 grid gap-6 md:grid-cols-2">
                      {features.map((feature) => (
                        <div key={feature.title} className="p-6">
                          <h3 className="text-lg font-semibold text-foreground">{feature.title}</h3>
                          <p className="mt-2 text-sm text-muted-foreground">{feature.description}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="landing-section min-h-[60vh] flex items-center">
                  <div className="grid gap-6 p-6 md:grid-cols-3 w-full">
                    {[
                      "SOL-backed margin",
                      "Command palette",
                      "Compact tables",
                    ].map((item) => (
                      <div key={item} className="p-6">
                        <Zap className="h-5 w-5 text-primary" />
                        <h4 className="mt-4 text-lg font-semibold">{item}</h4>
                        <p className="mt-2 text-sm text-muted-foreground">
                          Optimized for keyboard-first trading with deterministic latency budgets.
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Footer removed from landing page per request */}
              </div>

              {isScrolled && (
                <div className="absolute top-4 right-4 z-40">
                  {isAuth ? (
                    <Link href="/markets" className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 font-semibold text-background shadow-glow">
                      Launch App
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  ) : (
                    <button
                      onClick={() => setIsLoginOpen(true)}
                      className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 font-semibold text-background shadow-glow"
                    >
                      Get Started
                    </button>
                  )}
                </div>
              )}

            </div>

            {/* Right: chart area (slides to reveal home login) */}
            <div className="flex items-center justify-center no-wheel-forward">
              <div className="relative w-full h-[60vh] max-h-[60vh] overflow-hidden">
                <div className="absolute inset-0 -z-10 bg-grid-fade opacity-10" />

                {/* Chart pane: slides left when login opens */}
                <div className={`absolute inset-0 transition-transform duration-500 ${isLoginOpen ? '-translate-x-full' : 'translate-x-0'}`}>
                  <div className="w-full h-full flex items-center justify-center overflow-hidden">
                    <EmbeddedChart mint="CSrwNk6B1DwWCHRMsaoDVUfD5bBMQCJPY72ZG3Nnpump" height="100%" fullBleed />
                  </div>
                </div>

                {/* Login pane: appears directly in place (fade + scale) — left aligned in the right panel */}
                <div className={`absolute inset-0 flex items-center justify-start pl-12 transition-all duration-300 transform ${isLoginOpen ? 'opacity-100 scale-100 pointer-events-auto z-20' : 'opacity-0 scale-95 pointer-events-none'}`}>
                  <LandingPageLoginForm onClose={() => setIsLoginOpen(false)} />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}