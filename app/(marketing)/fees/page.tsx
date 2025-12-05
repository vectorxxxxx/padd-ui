import { Footer } from "@/components/layout/Footer";
import { MOCK_FEES } from "@/lib/constants";

export default function FeesPage() {
  return (
    <div className="space-y-10 px-4 py-12 md:px-10">
      <header className="space-y-3">
        <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">Fees</p>
        <h1 className="text-3xl font-semibold text-foreground">Tiered maker / taker, liquidation rebates.</h1>
        <p className="text-muted-foreground">Volume calculated via PADD Score (vault contributions + maker inventory).</p>
      </header>
      <div className="rounded-3xl border border-border/60 bg-panel/60">
        <div className="w-full overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-panel/80 text-xs uppercase tracking-[0.3em] text-muted-foreground sticky top-0 z-10">
              <tr>
                <th className="px-4 py-3 text-left">Tier</th>
                <th className="px-4 py-3 text-left">Requirement</th>
                <th className="px-4 py-3 text-right">Maker</th>
                <th className="px-4 py-3 text-right">Taker</th>
                <th className="px-4 py-3 text-right">Liq Fee</th>
                <th className="px-4 py-3 text-right">Bonus</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {MOCK_FEES.map((tier) => (
                <tr key={tier.tier}>
                  <td className="px-4 py-4 font-semibold text-foreground">{tier.tier}</td>
                  <td className="px-4 py-4 text-muted-foreground">{tier.requirement}</td>
                  <td className="px-4 py-4 text-right text-success-foreground">{(tier.maker * 100).toFixed(3)}%</td>
                  <td className="px-4 py-4 text-right">{(tier.taker * 100).toFixed(3)}%</td>
                  <td className="px-4 py-4 text-right">{(tier.liquidationFee * 100).toFixed(2)}%</td>
                  <td className="px-4 py-4 text-right text-accent">{(tier.bonus * 100).toFixed(2)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <Footer />
    </div>
  );
}
