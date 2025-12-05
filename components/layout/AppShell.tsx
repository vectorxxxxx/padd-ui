"use client";

import { useState, type ReactNode } from "react";

import { Navbar } from "@/components/layout/Navbar";
import { Sidebar } from "@/components/layout/Sidebar";
import TickerLine from '@/components/terminal/TickerLine';
import { cn } from "@/lib/utils";

interface AppShellProps {
  children: ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    // prevent the whole page from scrolling horizontally; allow inner elements to scroll individually
    <div className="flex min-h-screen flex-col bg-background text-foreground overflow-x-hidden">
      <TickerLine />
      <Navbar onToggleSidebar={() => setSidebarOpen((prev) => !prev)} />
      <div className="flex flex-1">
        {sidebarOpen && (
          <div
            className="fixed inset-0 z-20 bg-black/50 lg:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        )}
        <div
          className={cn(
            "fixed inset-y-[calc(3rem+4rem+0.5rem)] left-0 z-30 w-64 bg-panel/95 px-3 py-4 shadow-xl transition-transform lg:hidden",
            sidebarOpen ? "translate-x-0" : "-translate-x-full"
          )}
        >
          <Sidebar isMobile />
        </div>
        <Sidebar collapsed={false} />
        <main className="flex-1 bg-gradient-to-b from-background via-background/80 to-background px-4 pb-16 pt-[calc(3rem+4rem+0.5rem)] lg:px-8 lg:ml-64 overflow-auto">
          <div className="mx-auto max-w-[1600px] w-full overflow-x-auto">{children}</div>
        </main>
      </div>
      {/* Command palette removed — search is now inline in the Navbar */}
    </div>
  );
}
