import { Footer } from "@/components/layout/Footer";

export default function ReferralPage() {
  const stats = [
    { label: "Your Code", value: "PADD-ORBIT" },
    { label: "Referrals", value: "48" },
    { label: "Volume", value: "$12.4M" },
    { label: "Earnings", value: "1,240 SOL" }
  ];

  return (
    <div className="space-y-12 px-4 py-12 md:px-10">
      <header className="space-y-2">
        <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">Referral</p>
        <h1 className="text-3xl font-semibold">Grow PADD with creator-grade rewards.</h1>
      </header>
      <div className="grid gap-4 md:grid-cols-4">
        {stats.map((stat) => (
          <div key={stat.label} className="rounded-2xl border border-border/60 bg-panel/60 p-4 text-center">
            <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">{stat.label}</p>
            <p className="mt-2 text-2xl font-semibold text-foreground">{stat.value}</p>
          </div>
        ))}
      </div>
      <Footer />
    </div>
  );
}
