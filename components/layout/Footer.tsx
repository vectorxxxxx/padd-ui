"use client";

import { FileText, Settings, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

type PriceData = { symbol: string; price: number; change24h: number; timestamp: number };

export function Footer() {
  const [prices, setPrices] = useState<Record<string, PriceData> | null>(null);
  const prevPricesRef = useRef<Record<string, PriceData> | null>(null);
  const [isStale, setIsStale] = useState<boolean>(false);
  const [lastUpdate, setLastUpdate] = useState<number | null>(null);

  useEffect(() => {
    let mounted = true;
    let t: any = null;

    async function fetchPrices() {
      try {
        const configuredBase = (process.env.NEXT_PUBLIC_API_URL || '').replace(/\/$/, '');
        const endpoints: string[] = [];
        if (configuredBase) endpoints.push(`${configuredBase}/api/prices`);
        endpoints.push('/api/prices');
        endpoints.push('http://localhost:5000/api/prices');

        for (const url of endpoints) {
          try {
            const res = await fetch(url, { cache: 'no-store' });
            if (!res.ok) continue;
            const json = await res.json();
            if (!mounted) return;
            if (json && json.success && json.data) {
              const d = json.data as Record<string, PriceData>;
              // store previous prices for comparison
              prevPricesRef.current = prices;
              setPrices(d);
              setIsStale(Boolean(json.isStale));
              // compute last update from timestamps if available
              try {
                const ts = Object.values(d).map((p: any) => Number(p?.timestamp || 0)).filter(Boolean);
                if (ts.length) setLastUpdate(Math.max(...ts));
                else setLastUpdate(Date.now());
              } catch {
                setLastUpdate(Date.now());
              }
              return;
            }
          } catch (err) {
            // try next endpoint
            continue;
          }
        }
      } catch (e) {
        // ignore top-level
      }
    }

    // initial
    void fetchPrices();
    // poll every 5s
    t = setInterval(() => { void fetchPrices(); }, 5000);

    return () => { mounted = false; if (t) clearInterval(t); };
  }, []);

  const fmt = (n: number | undefined | null) => {
    if (n == null || !Number.isFinite(n)) return '-';
    return `$${Number(n).toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
  };



  const ageLabel = (ts: number | null) => {
    if (!ts) return '';
    const s = Math.max(0, Math.floor((Date.now() - ts) / 1000));
    if (s < 60) return `${s}s`;
    const m = Math.floor(s / 60);
    if (m < 60) return `${m}m`;
    const h = Math.floor(m / 60);
    return `${h}h`;
  };

  return (
    <footer className="fixed bottom-0 left-0 right-0 h-6 border-t border-border/60 bg-background/75 text-xs text-foreground flex items-center z-40 backdrop-blur-xl">
      <div className="mx-auto max-w-[1600px] w-full px-3 lg:px-6 flex items-center justify-start">
        <div className="flex items-center gap-2 text-[10px]">
          {['BTC', 'ETH', 'SOL'].map((s) => {
            const p = prices?.[s];
            const prev = prevPricesRef.current?.[s]?.price;
            let priceClass = 'text-foreground/90';
            if (typeof prev === 'number' && typeof p?.price === 'number') {
              if (p!.price > prev) priceClass = 'text-emerald-400';
              else if (p!.price < prev) priceClass = 'text-rose-400';
              else priceClass = 'text-foreground/90';
            }

            const spec: Record<string, { src: string; color: string; bg?: string; format: (n: number) => string }> = {
              BTC: {
                src: '/btc.svg',
                color: 'text-amber-400',
                bg: 'bg-amber-900',
                format: (n) => (n >= 1000 ? `$${(n / 1000).toFixed(1)}K` : `$${Math.round(n)}`)
              },
              ETH: {
                src: '/eth.svg',
                color: 'text-sky-400',
                format: (n) => `$${Math.round(n)}`
              },
              SOL: {
                src: '/sol.svg',
                color: 'text-emerald-400',
                format: (n) => `$${Number(n).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
              }
            };

            const cfg = spec[s] || { src: '/btc.svg', color: 'text-foreground/90', format: (n: number) => fmt(n) };

            return (
              <div key={s} className="flex items-center gap-1">
                <div className={`inline-flex items-center justify-center rounded-full p-0.5 ${cfg.bg ?? ''}`}>
                  <img src={cfg.src} alt={s} className="h-3 w-3" />
                </div>
                <span className={`${cfg.color} ${priceClass} text-[10px]`}>
                  {p?.price != null ? cfg.format(p.price) : '-'}
                </span>
              </div>
            );
          })}
        </div>

        <div className="ml-auto flex items-center gap-2">
          <div className="inline-flex items-center gap-2 px-2 py-[2px] rounded-full bg-emerald-700 text-emerald-50 text-[9px] font-medium">
            <span className="inline-block h-2 w-2 rounded-full bg-emerald-400" />
            <span>Connection is stable</span>
          </div>
          <SettingsButton />
          <IconButton Icon={FileText} href="/docs" ariaLabel="Docs" />
          <IconButton Icon={X} href="/" ariaLabel="Close" />
        </div>

      </div>
    </footer>
  );
}

function SettingsButton() {
  const router = useRouter();

  const onActivate = () => {
    void router.push('/settings');
  };

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label="Settings"
      onClick={onActivate}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onActivate(); } }}
      className="ml-auto inline-flex items-center justify-center rounded p-1 text-muted-foreground group hover:text-foreground focus:outline-none bg-transparent cursor-pointer"
      style={{ backgroundImage: 'none', backgroundColor: 'transparent' }}
    >
      <Settings className="h-3 w-3 transition-transform duration-200 ease-in-out group-hover:rotate-90" />
    </div>
  );
}

function IconButton({ Icon, href, ariaLabel }: { Icon: any; href: string; ariaLabel: string }) {
  const router = useRouter();
  const onActivate = () => { void router.push(href); };

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={ariaLabel}
      onClick={onActivate}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onActivate(); } }}
      className="inline-flex items-center justify-center rounded p-1 text-muted-foreground hover:text-foreground focus:outline-none bg-transparent cursor-pointer"
      style={{ backgroundImage: 'none', backgroundColor: 'transparent' }}
    >
      <Icon className="h-3 w-3 transition-transform duration-150 ease-in-out hover:scale-110" />
    </div>
  );
}

export default Footer;

