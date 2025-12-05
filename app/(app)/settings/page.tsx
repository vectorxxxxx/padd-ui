"use client";

import { useTheme } from "next-themes";

import { useUIStore } from "@/store/uiStore";
import { SegmentedTabs } from "@/components/common/SegmentedTabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export default function SettingsPage() {
  const { theme, setTheme } = useTheme();
  const density = useUIStore((state) => state.density);
  const setDensity = useUIStore((state) => state.setDensity);

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">Settings</p>
        <h1 className="text-2xl font-semibold">Preferences</h1>
      </header>
      <div className="space-y-4 rounded-2xl border border-border/60 bg-panel/60 p-6">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-sm font-semibold">Theme</p>
            <p className="text-xs text-muted-foreground">Light / Dark</p>
          </div>
          <SegmentedTabs
            options={[
              { label: "Dark", value: "dark" },
              { label: "Light", value: "light" }
            ]}
            value={theme ?? "dark"}
            onChange={(value) => setTheme(value)}
          />
        </div>
        <div className="flex flex-col gap-3 border-t border-border/60 pt-4 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-sm font-semibold">Density</p>
            <p className="text-xs text-muted-foreground">Compact vs. Comfortable tables</p>
          </div>
          <SegmentedTabs
            options={[
              { label: "Comfort", value: "comfortable" },
              { label: "Compact", value: "compact" }
            ]}
            value={density}
            onChange={(value) => setDensity(value as "comfortable" | "compact")}
          />
        </div>
        <div className="flex flex-col gap-3 border-t border-border/60 pt-4 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-sm font-semibold">Language</p>
            <p className="text-xs text-muted-foreground">next-intl scaffold</p>
          </div>
          <Select defaultValue="en">
            <SelectTrigger className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="en">English</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
    </div>
  );
}
