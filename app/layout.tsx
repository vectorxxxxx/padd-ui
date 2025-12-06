import type { Metadata, Viewport } from "next";
import { NextIntlClientProvider } from "next-intl";
import { Inter_Tight } from "next/font/google";
import type { ReactNode } from "react";

import "@/app/globals.css";
import ConditionalFooter from "@/components/layout/ConditionalFooter";
import { Toaster } from "@/components/ui/toaster";
import { defaultLocale, getMessages } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { QueryProvider } from "@/providers/QueryProvider";
import { ThemeProvider } from "@/providers/ThemeProvider";
import { WalletProvider } from "@/providers/WalletProvider";

const interTight = Inter_Tight({
  subsets: ["latin"],
  variable: "--font-inter-tight",
  display: "swap"
});

export const metadata: Metadata = {
  title: "PADD | SOL-Collateralized Perps",
  description:
    "PADD is a Solana-based perpetual venue with SOL-backed margin, per-token vaults, and CEX-grade trading surfaces.",
  // use paddlogo.png from public as favicon/source icon
  icons: { icon: "/paddlogo.png", shortcut: "/paddlogo.png" },
  openGraph: {
    title: "PADD",
    description: "Protocol-grade perp venue on Solana",
    url: "https://padd.trade",
    siteName: "PADD",
    images: [{ url: "/og.png", width: 1200, height: 630 }]
  },
  twitter: {
    card: "summary_large_image",
    site: "@padd",
    creator: "@padd"
  }
};

export const viewport: Viewport = {
  themeColor: "#0F0E11",
  colorScheme: "dark"
};

interface RootLayoutProps {
  children: ReactNode;
}

export default async function RootLayout({ children }: RootLayoutProps) {
  const messages = await getMessages();

  return (
    <html lang={defaultLocale} suppressHydrationWarning>
      <body className={cn(interTight.variable, "antialiased bg-background text-foreground")}>
        <NextIntlClientProvider locale={defaultLocale} messages={messages}>
          <ThemeProvider>
            <QueryProvider>
              <WalletProvider>
                {children}
                <Toaster />
                <ConditionalFooter />
              </WalletProvider>
            </QueryProvider>
          </ThemeProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
