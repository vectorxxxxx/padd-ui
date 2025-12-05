import { getAdminDb } from "@/lib/firebaseAdmin";
import { NextResponse } from "next/server";

// Server-side API: list vaults from Realtime DB and map to UI Vault shape
export async function GET() {
    try {
        const db = getAdminDb();
        const snap = await db.ref("/vaults").get();
        const obj = snap.exists() ? snap.val() : {};

        // read SOL price once to convert SOL-denominated TVLs to USD
        const solPriceSnap = await getAdminDb().ref('/price_cache/WSOL_MINT').get();
        const solPrice = solPriceSnap.exists() ? Number(solPriceSnap.val()?.priceUsd) : null;

        const vaults = Object.keys(obj || {}).map((mint) => {
            const v: any = obj[mint] || {};
            const tvlSol = Number(v.tvlSol || 0);
            const totalBorrowsSol = Number(v.totalBorrowsSol || 0);
            // utilization should be computed in SOL units when possible
            const utilization = tvlSol > 0 ? Math.min(1, totalBorrowsSol / tvlSol) : 0;
            const apr = (v.params && v.params.feeBps) ? (v.params.feeBps / 10000) : 0;

            // Compute TVL in USD according to vault currency
            const currency = v.currency ? String(v.currency).toUpperCase() : null;
            let tvlUsd: number | null = null;
            if (currency && ['USD', 'USDC', 'USDT'].includes(currency)) {
                tvlUsd = Number(v.tvlUsd ?? v.tvl ?? 0);
            } else if (currency && ['SOL'].includes(currency)) {
                if (solPrice != null) tvlUsd = tvlSol * solPrice;
                else tvlUsd = Number(v.tvlUsd ?? v.tvl ?? 0);
            } else {
                // fallback: prefer explicit tvlUsd, else attempt to convert tvlSol
                if (typeof v.tvlUsd === 'number') tvlUsd = Number(v.tvlUsd);
                else if (solPrice != null) tvlUsd = tvlSol * solPrice;
                else tvlUsd = Number(v.tvl ?? tvlSol ?? 0);
            }

            return {
                id: String(mint),
                symbol: String(mint),
                // prefer stored v.name (client supplied), then displayName, then mint
                name: (v.name || v.displayName) ? String(v.name || v.displayName) : String(mint),
                // tvl: provide TVL in USD for the UI; also include tvlSol for callers that need SOL units
                tvl: tvlUsd ?? 0,
                tvlSol,
                tvlUsd,
                utilization,
                apr,
                status: (v.status === "ACTIVE" ? "open" : (v.status || "paused") as any),
                creator: v.creatorUid || "",
                guardRails: [
                    {
                        utilizationUpperPct: (v.params && v.params.utilizationUpperPct) || 0.9,
                        utilizationLowerPct: (v.params && v.params.utilizationLowerPct) || 0,
                        haltOnUpper: true,
                        haltOnLower: false
                    }
                ]
            };
        });

        return NextResponse.json({ vaults });
    } catch (err: any) {
        console.error("/api/engine/vaults/list error", err);
        return NextResponse.json({ error: err?.message ?? String(err) }, { status: 500 });
    }
}
