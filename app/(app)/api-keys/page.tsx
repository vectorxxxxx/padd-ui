import { Button } from "@/components/ui/button";

export default function ApiKeysPage() {
  return (
    <div className="space-y-6">
      <header className="flex items-center justify-between">
        <div>
          <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">API Keys</p>
          <h1 className="text-2xl font-semibold">Programmatic access (placeholder)</h1>
        </div>
        <Button disabled variant="outline">
          Create Key
        </Button>
      </header>
      <div className="rounded-2xl border border-dashed border-border/60 p-8 text-center text-sm text-muted-foreground">
        SDK wiring pending. REST + WebSocket keys will surface here.
      </div>
    </div>
  );
}
