"use client";

import { SkeletonRow } from "@/components/common/SkeletonRow";
import { VaultCard } from "@/components/vaults/VaultCard";
import { VaultCreateDialog } from "@/components/vaults/VaultCreateDialog";
import { useVaults } from "@/hooks/useVaults";
import { auth } from "@/src/lib/firebaseClient";
import { onAuthStateChanged } from "firebase/auth";
import { useEffect, useState } from "react";

export default function VaultsPage() {
  const { data, isLoading } = useVaults();
  const [userUid, setUserUid] = useState<string | null>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => setUserUid(u ? u.uid : null));
    return () => unsub();
  }, []);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">Vaults</p>
          <h1 className="text-2xl font-semibold">Creator per-token Perps</h1>
        </div>
        <VaultCreateDialog />
      </header>
      {isLoading ? (
        <div className="space-y-3 rounded-2xl border border-border/60 bg-panel/60 p-4">
          {Array.from({ length: 3 }).map((_, idx) => (
            <SkeletonRow key={idx} columns={3} />
          ))}
        </div>
      ) : data && data.length > 0 ? (
        <div className="flex flex-wrap gap-4">
          {data.map((vault) => (
            <div key={vault.id} className="flex-shrink-0">
              <VaultCard
                vault={vault}
                isCreator={Boolean(vault.creator && userUid && String(vault.creator) === String(userUid))}
              />
            </div>
          ))}
        </div>
      ) : (
        <div className="rounded-2xl border border-border/60 bg-panel/60 p-6 text-center">
          <p className="text-lg font-semibold">No vaults found</p>
          <p className="text-sm text-muted-foreground mt-2">There are currently no vaults deployed. Create one to get started.</p>
          <div className="mt-4">
            <VaultCreateDialog />
          </div>
        </div>
      )}
    </div>
  );
}
