import { MOCK_ANNOUNCEMENTS } from "@/lib/constants";
import { Footer } from "@/components/layout/Footer";

export default function AnnouncementsPage() {
  return (
    <div className="space-y-10 px-4 py-12 md:px-10">
      <header className="space-y-2">
        <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">Announcements</p>
        <h1 className="text-3xl font-semibold text-foreground">Exchange + protocol broadcasts.</h1>
      </header>
      <div className="grid gap-6 md:grid-cols-2">
        {MOCK_ANNOUNCEMENTS.map((item) => (
          <article key={item.id} className="rounded-2xl border border-border/60 bg-panel/60 p-6">
            <div className="flex items-center justify-between text-xs uppercase tracking-[0.3em] text-muted-foreground">
              <span>{item.tag}</span>
              <time>{new Date(item.publishAt).toLocaleString()}</time>
            </div>
            <h2 className="mt-3 text-xl font-semibold text-foreground">{item.title}</h2>
            <p className="mt-2 text-sm text-muted-foreground">{item.summary}</p>
            <p className="mt-4 text-sm text-foreground/80">{item.body}</p>
          </article>
        ))}
      </div>
      <Footer />
    </div>
  );
}
