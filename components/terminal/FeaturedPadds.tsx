"use client";

import { SkeletonRow } from "@/components/common/SkeletonRow";
import { VaultCard } from "@/components/vaults/VaultCard";
import { useVaults } from "@/hooks/useVaults";

export default function FeaturedPadds() {
    const { data, isLoading } = useVaults();

    return (
        <aside className="hidden lg:block w-80">
            <div className="sticky top-6 space-y-3">
                <div className="rounded-2xl border border-border/60 bg-panel/60 p-3">
                    <div className="flex items-center justify-between px-1 py-1 mb-2">
                        <h3 className="text-sm font-semibold">Featured Padds</h3>
                    </div>
                    {isLoading ? (
                        <div className="space-y-2">
                            {Array.from({ length: 3 }).map((_, i) => (
                                <div key={i} className="mb-2">
                                    <SkeletonRow columns={2} />
                                </div>
                            ))}
                        </div>
                    ) : data && data.length > 0 ? (
                        <div className="space-y-3 mt-2">
                            {data.slice(0, 4).map((vault) => (
                                <VaultCard key={vault.id} vault={vault} fluid className="w-full" />
                            ))}
                        </div>
                    ) : (
                        <div className="text-sm text-muted-foreground">No featured padds available.</div>
                    )}
                </div>
            </div>
        </aside>
    );
}
