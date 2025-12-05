import { MOCK_FUNDING } from "@/lib/constants";
import { formatCountdown, formatFunding } from "@/lib/format";

export default function FundingPage() {
  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">Funding</p>
        <h1 className="text-2xl font-semibold">Rates & schedule</h1>
      </header>
      <div className="rounded-2xl border border-border/60 bg-panel/60">
        <div className="w-full overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-panel/70 text-xs uppercase tracking-[0.3em] text-muted-foreground sticky top-0 z-10">
              <tr>
                <th className="px-4 py-3 text-left">Market</th>
                <th className="px-4 py-3 text-right">Current</th>
                <th className="px-4 py-3 text-right">Next</th>
                <th className="px-4 py-3 text-right">Countdown</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {MOCK_FUNDING.map((entry) => (
                <tr key={entry.symbol}>
                  <td className="px-4 py-4 font-semibold">{entry.symbol}</td>
                  <td className="px-4 py-4 text-right">{formatFunding(entry.rate)}</td>
                  <td className="px-4 py-4 text-right text-muted-foreground">{formatFunding(entry.nextRate)}</td>
                  <td className="px-4 py-4 text-right">{formatCountdown(entry.nextEta)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
