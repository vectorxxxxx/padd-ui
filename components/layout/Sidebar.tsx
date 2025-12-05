"use client";

import {
  Activity,
  Layers3,
  ListOrdered,
  LockKeyhole,
  Radio,
  Shield,
  WalletCards
} from "lucide-react";
import { useTranslations } from "next-intl";
import { usePathname, useRouter } from "next/navigation";

import { cn } from "@/lib/utils";

const routes = [
  { href: "/terminal", icon: Activity, label: "nav.terminal" },
  { href: "/markets", icon: Activity, label: "nav.markets" },
  // trade route removed
  { href: "/leaderboard", icon: Shield, label: "nav.leaderboard" },
  { href: "/funding", icon: Radio, label: "nav.funding" },
  { href: "/vaults", icon: Layers3, label: "nav.vaults" },
  { href: "/portfolio", icon: WalletCards, label: "nav.portfolio" },
  { href: "/orders", icon: ListOrdered, label: "nav.orders" },
  { href: "/api-keys", icon: LockKeyhole, label: "nav.apiKeys" }
];

interface SidebarProps {
  collapsed?: boolean;
  isMobile?: boolean;
}

export function Sidebar({ collapsed, isMobile }: SidebarProps) {
  const pathname = usePathname();
  const t = useTranslations();

  return (
    <aside
      className={cn(
        // keep full-height panel; on desktop make it fixed so it doesn't scroll with the page
        "glass-panel h-[calc(100vh-7.5rem)] flex-col border-r border-border/60 px-4 py-6",
        // mobile: hidden on desktop breakpoints; desktop: fixed left column
        !isMobile && "hidden lg:fixed lg:left-0 lg:top-[calc(3rem+4rem+0.5rem)] lg:z-20 lg:w-64 lg:flex",
        collapsed && "lg:w-16"
      )}
    >
      {/* header removed (App label + icon) */}
      <nav className="mt-6 space-y-1">
        {routes.map((route) => {
          const Icon = route.icon;
          const active = pathname.startsWith(route.href);
          return <SidebarLink key={route.href} href={route.href} active={active} icon={Icon} label={t(route.label)} />;
        })}
      </nav>
    </aside>
  );
}

function SidebarLink({ href, active, icon: Icon, label }: { href: string; active: boolean; icon: any; label: string }) {
  const router = useRouter();

  return (
    // keep semantics as a link but use router.push on click as a robust fallback
    <a
      href={href}
      onClick={(e) => {
        e.preventDefault();
        router.push(href);
      }}
      className={cn(
        "group flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors",
        active ? "bg-primary/15 text-primary-foreground" : "text-muted-foreground hover:bg-panel/80 hover:text-foreground"
      )}
    >
      <Icon className="h-4 w-4" />
      <span>{label}</span>
    </a>
  );
}
