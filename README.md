# PADD UI

Solana-first, SOL-collateralized perpetual exchange interface for PADD. Built with Next.js 15 App Router, Tailwind, shadcn/ui, TanStack Query/Table, lightweight-charts, and the Solana Wallet Adapter.

## Getting Started

1. **Install dependencies**

   ```bash
   yarn install
   ```

2. **Environment variables**

   Copy `.env.local` (already seeded) and update as needed:

   ```bash
   NEXT_PUBLIC_RPC_URL=https://api.devnet.solana.com
   NEXT_PUBLIC_PADD_PROGRAM_ID=T6Ui9tKHYGfDHtX6hxEmh58eL77Mpdm1KwXJmquTA6V
   NEXT_PUBLIC_DEFAULT_SYMBOL=BONK
   ```

3. **Run the app**

   ```bash
   # Development
   yarn dev

   # Production build & serve
   yarn build
   yarn start
   ```

4. **Quality checks**

   ```bash
   yarn lint
   yarn typecheck
   ```

## Highlights

- **App Router + RSC**: Marketing + authenticated app routes, ISR-ready.
- **Design system**: Tailwind CSS variables with glass panels, custom `themeTokens`, shadcn/ui primitives, Inter Tight typography, compact/comfortable density toggle.
- **Trading terminal**: lightweight-charts candlesticks + depth, virtualized orderbook & trades, zod + react-hook-form order form, leverage slider, live ticker/orderbook/trade streams with mock sockets.
- **Data layer**: TanStack Query hooks (`useMarkets`, `useTicker`, `useOrderbook`, etc.) powered by mock SDK + TODO markers for the real `/sdk`.
- **State & UX**: Zustand UI store, next-themes theme switching, command palette (`⌘/Ctrl + K`), wallet connection via Solana Wallet Adapter.
- **Domain views**: Markets, Trade, Leaderboard, Funding, Vaults, Portfolio, Orders, Settings, API Keys; marketing landing + content pages (fees, announcements, status, referral, docs redirect).

## Integrating the real SDK

- `lib/paddClient.ts` and `lib/sockets.ts` contain clearly marked `TODO` comments. Replace the mock fetchers/streams with the production PADD SDK + WebSocket feeds living under `/sdk`.
- Hooks under `hooks/` and UI widgets already expect those shapes—swap the underlying client without touching components.

## Notes

- Styling keeps to the requested palette: PADD violet (`#7C5CFC`), soft gold accent, near-black panels, success/danger accents, and glass treatments.
- Keyboard shortcuts:
  - `⌘/Ctrl + K`: command palette for markets & key pages.
- Wallet-dependent actions (order entry, manage vaults) respect the adapter connection state.

## Engine (Mock PADD Engine)

This repository includes a server-side mock engine that stores vaults, positions, trades, events and a price cache in Firebase Realtime Database. It is designed to be called from the UI via typed API routes and to be run as cron scripts for price syncing and liquidation.

Server files (new):

- `lib/firebaseAdmin.ts` - Firebase Admin SDK init (server-only). Uses `FB_PROJECT_ID`, `FB_CLIENT_EMAIL`, `FB_PRIVATE_KEY`, `FB_DB_URL`.
- `engine/math.ts` - Leverage, PnL, interest, MR helpers with documented assumptions.
- `engine/schema.ts` - `zod` schemas and TS types for the API payloads.
- `engine/priceSync.ts` - small syncer that writes `/price_cache/{mint}`.
- `engine/liquidator.ts` - scans `/positions` and liquidates positions under MMR.
- `engine/engine.ts` - core actions: `createVault`, `creatorDeposit`, `openLong`, `closeLong`.
- `app/api/engine/*` - typed Next.js App Router endpoints that verify ID tokens and call engine actions.
- `scripts/run-price-sync.ts` and `scripts/run-liquidator.ts` - one-shot scripts usable by cron.

Env vars required for server engine (do not change the client NEXT_PUBLIC_* vars):

```
FB_PROJECT_ID=...
FB_CLIENT_EMAIL=...
FB_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"
FB_DB_URL=...

# optional price sources
DEXSCREENER_BASE=https://api.dexscreener.com
JUP_PRICE_URL=https://price.jup.ag/v6/price
PYTH_PUBLIC=false
```

Scripts (add to `package.json`):

```
"engine:price": "tsx scripts/run-price-sync.ts",
"engine:liquidator": "tsx scripts/run-liquidator.ts",
```

Data paths used (Realtime DB):

- `/price_cache/{mint}`
- `/vaults/{mint}`
- `/positions/{uid}/{mint}/{posId}`
- `/trades/{mint}/{eventId}`
- `/events/{mint}/{eventId}`

Notes:
- API routes verify Firebase ID tokens server-side — existing client auth wiring is not changed.
- All writes to the DB are performed by the server (admin SDK); clients should only submit intents and read data.
- See `engine/math.ts` for the exact math formulas and assumptions.


Enjoy trading on PADD!
