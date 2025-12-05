export const themeTokens = {
  brand: {
    name: "PADD",
    primary: "var(--primary)",
    accent: "var(--accent)",
    background: "var(--background)",
    panel: "var(--card)",
    border: "var(--border)",
    success: "hsl(var(--padd-success))",
    danger: "hsl(var(--padd-danger))"
  },
  gradients: {
    hero: "radial-gradient(circle at 20% 20%, rgba(124,92,252,0.25), transparent 45%), radial-gradient(circle at 80% 0%, rgba(248,213,126,0.2), transparent 50%)",
    card: "linear-gradient(140deg, rgba(15,16,24,0.9), rgba(10,10,18,0.7))"
  },
  layout: {
    navHeight: 64,
    sidebarWidth: 280,
    gutter: 16,
    glassBorder: "1px solid rgba(255,255,255,0.04)"
  },
  typography: {
    family: "\"Inter Tight\", \"Inter\", system-ui",
    baseLineHeight: 1.18,
    compactLineHeight: 1.08
  },
  motion: {
    duration: {
      fast: 0.12,
      normal: 0.2,
      slow: 0.35
    },
    easings: {
      precise: "cubic-bezier(0.4, 0, 0.2, 1)",
      snap: "cubic-bezier(0.15, 1.15, 0.15, 1)"
    }
  }
};

export type ThemeTokens = typeof themeTokens;
