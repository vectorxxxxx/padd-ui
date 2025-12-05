import { Footer } from "@/components/layout/Footer";
import { MOCK_STATUS } from "@/lib/constants";

export default function StatusPage() {
  return (
    <div className="space-y-12 px-4 py-12 md:px-10">
      <header>
        <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">Status</p>
        <h1 className="mt-2 text-3xl font-semibold">Subsystem uptime (mock).</h1>
      </header>
      <div className="space-y-4">
        {MOCK_STATUS.map((metric) => (
          <div key={metric.system} className="rounded-2xl border border-border/60 bg-panel/60 p-4">
            <div className="flex items-center justify-between text-sm">
              <div>
                <p className="font-semibold">{metric.system}</p>
                <p className="text-xs text-muted-foreground">{metric.status}</p>
              </div>
              <div className="flex gap-1">
                {metric.uptime.map((value, idx) => (
                  <span
                    key={`${metric.system}-${idx}`}
                    className="h-8 w-2 rounded-full"
                    style={{
                      backgroundColor:
                        value >= 1 ? "hsl(var(--padd-success))" : value >= 0.75 ? "hsl(var(--padd-accent))" : "hsl(var(--padd-danger))"
                    }}
                  />
                ))}
              </div>
            </div>
          </div>
        ))}
      </div>
      <Footer />
    </div>
  );
}
