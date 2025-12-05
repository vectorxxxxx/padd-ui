"use client";

import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { MoonStar, SunMedium } from "lucide-react";
import { useTheme } from "next-themes";

const themes: Array<{ label: string; value: string; icon: React.ReactNode }> = [
  { label: "Dark", value: "dark", icon: <MoonStar className="h-4 w-4" /> },
  { label: "Light", value: "light", icon: <SunMedium className="h-4 w-4" /> }
];

export function ThemeSwitcher() {
  const { theme, setTheme } = useTheme();

  const active = themes.find((item) => item.value === theme) ?? themes[0];

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="rounded-full border border-border/70">
          {active.icon}
          <span className="sr-only">Toggle theme</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-40">
        {themes.map((item) => (
          <DropdownMenuItem
            key={item.value}
            className="flex items-center gap-2"
            onClick={() => setTheme(item.value)}
          >
            {item.icon}
            {item.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
