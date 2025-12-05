import { create } from "zustand";
import type { Density } from "@/lib/types";

interface UIState {
  density: Density;
  compactMode: boolean;
  pinnedMarkets: string[];
  commandPaletteOpen: boolean;
  setDensity: (density: Density) => void;
  toggleCompact: () => void;
  togglePinned: (symbol: string) => void;
  setCommandPaletteOpen: (open: boolean) => void;
}

export const useUIStore = create<UIState>((set) => ({
  density: "comfortable",
  compactMode: false,
  pinnedMarkets: [],
  commandPaletteOpen: false,
  setDensity: (density) => set({ density }),
  toggleCompact: () => set((state) => ({ compactMode: !state.compactMode })),
  togglePinned: (symbol) =>
    set((state) => {
      const exists = state.pinnedMarkets.includes(symbol);
      return {
        pinnedMarkets: exists
          ? state.pinnedMarkets.filter((s) => s !== symbol)
          : [...state.pinnedMarkets, symbol]
      };
    }),
  setCommandPaletteOpen: (open) => set({ commandPaletteOpen: open })
}));
