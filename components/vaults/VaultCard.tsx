"use client";

import { Number } from "@/components/common/Number";
import { Button } from "@/components/ui/button";
import { useImageColors } from "@/hooks/useImageColors";
import { useInView } from '@/hooks/useInView';
import { useUsername } from '@/hooks/useUsername';
import type { Vault } from "@/lib/types";
import { makeCardStyle } from '@/lib/ui/gradient';
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

interface VaultCardProps {
  vault: Vault;
  isCreator?: boolean;
  fluid?: boolean; // when true, let parent size card (useful for grid/wrappers)
  percentWidth?: string; // e.g. '50%'
  percentHeight?: string; // e.g. '40%'
  className?: string;
}

function CreatorDisplay({ creatorId }: { creatorId?: string | null | undefined }) {
  const id = creatorId ? String(creatorId) : null;
  const { username } = useUsername(id);
  const display = username ?? (id ? `${id.slice(0, 6)}…` : '');
  return <p className="font-mono text-xs">{display}</p>;
}

export function VaultCard({ vault, isCreator, fluid, percentWidth, percentHeight, className }: VaultCardProps) {
  const router = useRouter();
  const [logo, setLogo] = useState<string | null>(null);
  const { ref, inView } = useInView<HTMLDivElement>();

  function getImageSrc(u?: string | null) {
    if (!u) return '';
    if (u.startsWith('data:') || u.startsWith('/')) return u;
    if (u.startsWith('//')) return `https:${u}`;
    if (u.startsWith('http://') || u.startsWith('https://')) {
      try {
        const useProxy = (process && (process.env as any).NEXT_PUBLIC_USE_IMAGE_PROXY) === 'true';
        const urlLower = u.toLowerCase();
        const base = (process && (process.env as any).NEXT_PUBLIC_API_URL) ? (process.env as any).NEXT_PUBLIC_API_URL : '';
        const proxyPath = base ? `${base.replace(/\/$/, '')}/api/proxy-image?url=${encodeURIComponent(u)}` : `/api/proxy-image?url=${encodeURIComponent(u)}`;
        if (useProxy || urlLower.endsWith('.gif')) return proxyPath;
      } catch {
        // ignore
      }
      return u;
    }
    return u;
  }

  const imgUrl = getImageSrc(logo || null);
  // debug: log state so we can trace why color fetches may not fire
  try {
    // eslint-disable-next-line no-console
    console.debug('[VaultCard] logo:', logo, 'imgUrl:', imgUrl, 'inView:', inView);
  } catch (e) { }

  const { colors } = useImageColors(inView ? imgUrl : null);

  try {
    // eslint-disable-next-line no-console
    console.debug('[VaultCard] colors:', colors);
  } catch (e) { }

  useEffect(() => {
    let mounted = true;
    async function lookup() {
      try {
        // Prefer symbol, then name, then id
        const q = encodeURIComponent(String(vault.symbol || vault.name || vault.id || '').trim());
        if (!q) return;
        const base = process.env.NEXT_PUBLIC_API_URL ?? '';
        const url = base ? `${base.replace(/\/$/, '')}/api/gmgn/search?q=${q}&chain=sol` : `/api/gmgn/search?q=${q}&chain=sol`;
        const res = await fetch(url);
        if (!res.ok) return;
        const json = await res.json().catch(() => null);
        const coin = json?.data?.coins && Array.isArray(json.data.coins) && json.data.coins[0];
        if (coin && coin.logo && mounted) {
          setLogo(coin.logo);
        }
      } catch (err) {
        // ignore
      }
    }
    lookup();
    return () => { mounted = false; };
  }, [vault.symbol, vault.name, vault.id]);
  const rawName = vault.name || '';
  let displayName = String(rawName);
  // normalize accidental debug prefixes like: name: "SOL/FOO-ABCD"
  displayName = displayName.replace(/^name:\s*/i, '');
  // strip surrounding quotes
  displayName = displayName.replace(/^['"]|['"]$/g, '');

  const style = makeCardStyle(colors) as React.CSSProperties;

  // apply percent sizing inline if provided (no wrappers required)
  const sizingStyle: React.CSSProperties = {};
  if (percentWidth) sizingStyle.width = percentWidth;
  if (percentHeight) sizingStyle.height = percentHeight;
  const mergedStyle = { ...style, ...sizingStyle };

  // ensure padding is included in the measured size
  (mergedStyle as any).boxSizing = (mergedStyle as any).boxSizing || 'border-box';

  // Base classes: responsive width and sensible min height. If `fluid` or percent props are provided,
  // let the parent control sizing (use w-full). Otherwise provide a comfortable card width.
  const sizeClasses = percentWidth || percentHeight ? '' : (fluid ? 'w-full' : 'w-full sm:w-72 md:w-80 lg:w-96');
  const rootClass = `${sizeClasses} ${className ?? ''} rounded-2xl border border-border/60 bg-panel/60 p-3 flex flex-col transform transition-transform duration-200 hover:scale-105 hover:z-10 z-0`;

  // make body stretchable with sensible min height and avoid forcing viewport units
  const bodyClass = 'flex flex-col h-auto min-h-[220px]';

  return (
    <div className="block w-full">
      <div ref={ref} className={rootClass} style={mergedStyle}>
        <div className={bodyClass}>
          {/* Header: avatar + title + status */}
          <div className="flex items-start justify-between min-h-[3.25rem]">
            <div className="flex items-center gap-3">
              {logo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={imgUrl} alt={displayName} className="w-8 h-8 sm:w-10 sm:h-10 rounded-md object-cover border border-border/40" onError={(e) => { (e.currentTarget as HTMLImageElement).onerror = null; (e.currentTarget as HTMLImageElement).src = '/avatar-fallback.svg'; }} />
              ) : (
                <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-md bg-border/40" />
              )}

              <div>
                <p className="font-semibold text-foreground truncate leading-tight" style={{ fontSize: 'clamp(14px, 1.6vw, 18px)' }}>{displayName}</p>
                <p className="text-[10px] sm:text-xs text-muted-foreground font-mono mt-1">{vault.id ? `${vault.id.slice(0, 6)}…${vault.id.slice(-4)}` : ''}</p>
              </div>
            </div>

            {/* status moved to footer */}
          </div>

          {/* Stats grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[10px] sm:text-xs flex-none">
            <div>
              <p className="text-muted-foreground">TVL</p>
              <Number value={vault.tvl} format="usd" bold />
            </div>
            <div>
              <p className="text-muted-foreground">APR</p>
              <Number value={vault.apr} format="percent" emphasizeSign />
            </div>
            <div>
              <p className="text-muted-foreground">Utilization</p>
              <div className="mt-1 h-1.5 rounded-full bg-border/60">
                <div
                  className="h-1.5 rounded-full bg-accent"
                  style={{ width: `${vault.utilization * 100}%` }}
                />
              </div>
            </div>
            <div>
              <p className="text-muted-foreground">Creator</p>
              <CreatorDisplay creatorId={vault.creator} />
            </div>
          </div>

          {/* Guard rails (wrap parts so they can stack on narrow cards) */}
          <div className="text-[10px] sm:text-xs text-muted-foreground flex-1 overflow-auto">
            {(vault.guardRails || []).map((rule, i) => {
              if (typeof rule === 'string') {
                return (
                  <div key={i} className="flex flex-wrap gap-2 items-start">
                    <span className="whitespace-nowrap">• {rule}</span>
                  </div>
                );
              }
              const upper = rule.utilizationUpperPct != null ? `${Math.round(rule.utilizationUpperPct * 100)}%` : "N/A";
              const lower = rule.utilizationLowerPct != null ? `${Math.round(rule.utilizationLowerPct * 100)}%` : "N/A";
              const parts = [`Upper: ${upper}`, `Lower: ${lower}`];
              if (rule.haltOnUpper) parts.push("Halt on upper");
              if (rule.haltOnLower) parts.push("Halt on lower");
              return (
                <div key={i} className="flex flex-wrap gap-2 items-start">
                  {parts.map((p, idx) => (
                    <span key={idx} className="whitespace-nowrap">{idx === 0 ? `• ${p}` : `• ${p}`}</span>
                  ))}
                </div>
              );
            })}
          </div>

          {/* Footer / actions */}
          <div className="flex gap-2 items-center flex-none py-2">
            <div className="flex-1 flex items-center">
              <span className="rounded-full border border-border/60 px-2 py-0.5 text-[10px] sm:text-xs uppercase tracking-[0.3em] text-muted-foreground">
                {vault.status}
              </span>
            </div>
            {isCreator ? (
              <Button className="flex-1 text-xs py-1.5" variant="default" onClick={() => router.push(`/vaults/${encodeURIComponent(vault.id)}`)}>
                Manage
              </Button>
            ) : (
              <Button className="flex-1 text-xs py-1.5" variant="default" onClick={() => router.push(`/vault/${encodeURIComponent(vault.id)}`)}>
                Trade
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
