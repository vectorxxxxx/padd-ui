"use client";

import { VaultCard } from '@/components/vaults/VaultCard';
import { useVaults } from '@/hooks/useVaults';
import { useTranslations } from "next-intl";
import dynamic from 'next/dynamic';

const LiveTrades = dynamic(() => import('@/components/terminal/LiveTrades').then(m => m.default), {
    ssr: false,
    loading: () => (
        <aside className="hidden lg:block w-80">
            <div className="rounded-2xl border border-border/60 bg-panel/60 p-4 sticky top-6">
                <div className="text-sm text-muted-foreground">Loading trades...</div>
            </div>
        </aside>
    )
});

export default function TerminalPage() {
    const t = useTranslations();
    // Vault list removed from terminal view per request.

    return (
        <div className="space-y-6">
            <header>
                <div className="flex items-start justify-between gap-4">
                    <div>
                        <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">{t('nav.terminal')}</p>
                    </div>
                </div>
            </header>

            <div className="flex items-start gap-4">
                {/* Featured Padds panel (left) - flexible, takes remaining space */}
                <aside className="hidden lg:block flex-1">
                    <div className="rounded-2xl border border-border/60 bg-panel/60 sticky top-6 p-3 h-[80vh] flex flex-col">
                        <div className="flex items-center justify-between px-1 py-1 mb-2">
                            <h3 className="text-sm font-semibold">Featured Padds</h3>
                        </div>
                        <div className="flex-1 overflow-y-auto hide-scrollbar">
                            <FeaturedPadds fill />
                        </div>
                    </div>
                </aside>

                {/* Live trades (right) - fixed width inside component */}
                <LiveTrades />
            </div>
        </div>
    );
}

function FeaturedPadds({ fill }: { fill?: boolean } = {}) {
    const { data, isLoading } = useVaults();

    if (isLoading) {
        return (
            <div className="space-y-6">
                <div className="rounded-2xl border border-border/60 bg-panel/60 p-4">
                    <div className="h-8 w-1/3 rounded bg-border/40 mb-2" />
                    <div className="space-y-2">
                        <div className="h-24 rounded bg-border/40" />
                        <div className="h-24 rounded bg-border/40" />
                    </div>
                </div>
            </div>
        );
    }

    if (!data || data.length === 0) {
        return <div className="text-sm text-muted-foreground">No featured padds.</div>;
    }

    // Show up to 4 featured vaults; render in a responsive 2-column grid
    const featured = data.slice(0, 4);
    return (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {featured.map((v) => (
                <div key={v.id} className="w-full">
                    <VaultCard vault={v} fluid={Boolean(fill)} />
                </div>
            ))}
        </div>
    );
}
