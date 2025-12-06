"use client";

import { toast } from "@/hooks/use-toast";
import firebaseApp, { auth } from "@/src/lib/firebaseClient";
import { zodResolver } from "@hookform/resolvers/zod";
import { getIdToken, onAuthStateChanged } from "firebase/auth";
import { ref as fbRef, getDatabase, onValue, push } from 'firebase/database';
import { useRouter } from 'next/navigation';
import React, { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { toast as sonnerToast } from "sonner";
import { z } from "zod";

import { Number as FormatNumber } from "@/components/common/Number";
import { LeverageSlider } from "@/components/trading/LeverageSlider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";

const schema = z.object({
  size: z.number().min(0.0001, "Size too small"),
  collateral: z.number().min(0.01, "Enter collateral"),
  price: z.number().optional(),
  leverage: z.number().min(1).max(5)
});

type OrderFormValues = z.infer<typeof schema>;

interface OrderFormProps {
  symbol: string;
  disabled?: boolean;
  prefillSize?: number;
  collateralSymbol?: string;
  capitalUsd?: number | null;
  baseCurrencyPriceUsd?: number | null;
  entryPriceUsd?: number | null;
  solPriceUsd?: number | null;
  // When true, render a reduced risk preview suitable for the vault details page
  vaultMode?: boolean;
  // Supply (total bought) value to display when in vault mode
  supplyGot?: number | null;
}

export function OrderForm({ symbol, disabled, prefillSize, collateralSymbol, capitalUsd, baseCurrencyPriceUsd, vaultMode, supplyGot }: OrderFormProps) {
  // accept optional prices from parent so we can send them to the backend
  const entryPriceProp = (arguments as any)[0]?.entryPriceUsd ?? null;
  const solPriceProp = (arguments as any)[0]?.solPriceUsd ?? null;
  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(Boolean(auth.currentUser));
  const [orderType, setOrderType] = useState<"market" | "limit">("market");
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const router = useRouter();
  const [userBalance, setUserBalance] = useState<number | null>(null);
  const normalizedCollateral = collateralSymbol ? collateralSymbol.toUpperCase() : undefined;
  const collateralSuffix = normalizedCollateral === 'SOL' ? 'SOL' : normalizedCollateral === 'USDT' ? 'USDT' : 'USDC';
  const defaultCollateral = normalizedCollateral === 'SOL' ? 1 : 100;
  const form = useForm<OrderFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      size: 1,
      collateral: defaultCollateral,
      price: 0,
      leverage: 3
    }
  });

  const values = form.watch();

  React.useEffect(() => {
    if (prefillSize == null || globalThis.Number.isNaN(Number(prefillSize))) return;
    const current = form.getValues('size');
    if (current !== prefillSize) {
      form.setValue('size', prefillSize);
    }
  }, [prefillSize, form]);

  // Update collateral default when currency changes
  useEffect(() => {
    const target = defaultCollateral;
    const current = form.getValues('collateral');
    if (current !== target) {
      form.setValue('collateral', target, { shouldDirty: false, shouldTouch: false });
    }
  }, [defaultCollateral, form]);

  // Emit leverage changes so supply calc can react
  useEffect(() => {
    try {
      const lev = values.leverage;
      if (typeof window !== 'undefined') {
        localStorage.setItem('leverage', String(lev));
        try {
          window.dispatchEvent(new CustomEvent('padd:debug-update', { detail: { leverage: lev } }));
        } catch {
          // ignore
        }
      }
    } catch {
      // ignore
    }
  }, [values.leverage]);

  // Emit debug updates when collateral changes so other UI (debug card) can pick it up immediately
  React.useEffect(() => {
    try {
      const v = values.collateral;
      if (typeof window !== 'undefined') {
        // write to localStorage (for existing polling fallback)
        localStorage.setItem('finalCollateral', String(v ?? ''));
        localStorage.setItem('collateral', String(v ?? ''));
        // dispatch a custom event for immediate listeners in the same tab
        try {
          window.dispatchEvent(new CustomEvent('padd:debug-update', { detail: { finalCollateral: v } }));
        } catch (e) {
          // ignore if CustomEvent not supported
        }
      }
    } catch (e) {
      // ignore
    }
  }, [values.collateral]);

  const risk = useMemo(() => {
    // Convert collateral to USD then apply leverage for notional; stablecoins are already USD
    const collUsd = normalizedCollateral === 'SOL'
      ? (baseCurrencyPriceUsd || 0) * (values.collateral || 0)
      : (values.collateral || 0);
    const notional = collUsd * (values.leverage || 1);
    const liq = notional * 0.74; // rough placeholder
    const imr = 1 / (values.leverage || 1);
    const fees = notional * 0.0005;
    return { collUsd, notional, liq, imr, fees };
  }, [normalizedCollateral, baseCurrencyPriceUsd, values.collateral, values.leverage]);

  const submit = (side: "long" | "short") => {
    const data = form.getValues();
    // Only implement Long flow for now
    if (side === 'long') {
      // guard + set processing state
      if (!auth.currentUser) {
        toast({ title: 'Please sign in to trade', variant: 'destructive' });
        try { sonnerToast.error('Please sign in to trade'); } catch { };
        return;
      }
      setIsProcessing(true);
      (async () => {
        try {

          // Resolve mint: try to find a vault matching the current symbol
          let mint = symbol;
          try {
            const listRes = await fetch('/api/engine/vaults/list');
            if (listRes.ok) {
              const j = await listRes.json();
              const vaults = (j && j.vaults) || [];
              const match = vaults.find((v: any) => (v.symbol && v.symbol.toUpperCase() === symbol.toUpperCase()) || (v.name && v.name.toUpperCase().includes(symbol.toUpperCase())));
              if (match && match.id) mint = match.id;
            }
          } catch (e) {
            // ignore and use symbol as mint
          }

          // Client-side pre-check: ensure user has enough stored balance (in SOL)
          try {
            const uid = auth.currentUser?.uid;
            if (uid) {
              // compute required collateral in SOL (match server logic)
              let collateralSol = 0;
              const cur = collateralSymbol ? String(collateralSymbol).toUpperCase() : undefined;
              if (cur && ['USDC', 'USDT', 'USD'].includes(cur)) {
                // need SOL price to convert USD -> SOL
                let sp = solPriceProp ?? baseCurrencyPriceUsd ?? null;
                if (!sp) {
                  try {
                    const priceRes = await fetch('/api/prices/sol');
                    if (priceRes.ok) {
                      const pj = await priceRes.json().catch(() => null);
                      sp = pj?.data?.price ?? pj?.price ?? sp;
                    }
                  } catch (e) { /* ignore */ }
                }
                if (sp && Number.isFinite(Number(sp)) && Number(sp) > 0) {
                  collateralSol = Number(data.collateral || 0) / Number(sp);
                } else {
                  // Unable to determine SOL price locally; skip pre-check and rely on server
                  collateralSol = -1;
                }
              } else {
                // collateral already in SOL
                collateralSol = Number(data.collateral || 0);
              }

              if (collateralSol >= 0) {
                try {
                  const profRes = await fetch(`/api/users/profile?uid=${encodeURIComponent(uid)}`);
                  if (profRes.ok) {
                    const pj = await profRes.json().catch(() => null);
                    const profile = pj?.profile ?? null;
                    const bal = profile?.balance ?? null;
                    const balNum = bal == null ? 0 : (typeof bal === 'string' ? Number(bal) : Number(bal));
                    if (!Number.isFinite(balNum)) {
                      // treat as zero
                    }
                    if (Number.isFinite(balNum) && balNum < collateralSol) {
                      toast({ title: 'Insufficient balance', description: 'Your account balance is insufficient for the requested collateral', variant: 'destructive' });
                      try { sonnerToast.error('Insufficient balance for this trade'); } catch { }
                      setIsProcessing(false);
                      return;
                    }
                  }
                } catch (e) {
                  // ignore profile fetch errors and proceed to server-side validation
                }
              }
            }
          } catch (e) {
            // ignore pre-check errors and proceed
          }

          if (!auth.currentUser) {
            setIsProcessing(false);
            toast({ title: 'Not signed in', description: 'Sign in to continue', variant: 'destructive' });
            return;
          }
          const idToken = await getIdToken(auth.currentUser);
          // Build a fuller payload from current UI state so backend can persist exactly
          // what the frontend used for its calculations.
          const payload: any = {
            mint,
            // frontend treats `collateral` as the user-entered value (in SOL or USD depending on vault)
            collateral: Number(data.collateral || 0),
            collateralCurrency: collateralSymbol ?? undefined,
            // prefer human-readable leverage (3 => 3x); backend will normalize
            leverage: Number(data.leverage || 1),
            // include computed values the UI already has
            entryPriceUsd: entryPriceProp ?? undefined,
            solPriceUsd: solPriceProp ?? undefined,
            supplyGot: supplyGot ?? undefined,
            feesUsd: Number((risk && (risk.fees ?? null)) ?? null),
          };

          const res = await fetch('/api/engine/open-long', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
            body: JSON.stringify(payload)
          });

          if (!res.ok) {
            const json = await res.json().catch(() => null);
            const msg = (json && json.error) || `HTTP ${res.status}`;
            toast({ title: 'Open long failed', description: String(msg), variant: 'destructive' });
            try { sonnerToast.error(`Open long failed: ${String(msg)}`); } catch { }
            return;
          }

          const json = await res.json().catch(() => null);

          // Write a simple trade record to Firebase Realtime Database. Only show
          // the success toast after the DB write completes so the user sees a
          // pop-up when both server responded 200 and the trade was persisted.
          try {
            const uid = auth.currentUser?.uid;
            if (uid) {
              const db = getDatabase(firebaseApp as any);
              const tradesRef = fbRef(db, `/trades/${uid}`);
              const supplyVal = (typeof supplyGot === 'number' && Number.isFinite(supplyGot))
                ? supplyGot
                : (typeof window !== 'undefined' ? Number(localStorage.getItem('supplyGot')) || null : null);

              const derived = json?.derived ?? json?.position ?? null;
              const collateralSolFromServer = derived?.collateralSol ?? null
              const borrowedSolFromServer = derived?.borrowSol ?? null
              const totalSolFromServer = (typeof collateralSolFromServer === 'number' ? Number(collateralSolFromServer) : 0) + (typeof borrowedSolFromServer === 'number' ? Number(borrowedSolFromServer) : 0)

              await push(tradesRef, {
                vaultId: mint,
                userId: uid,
                side: 'long',
                type: 'OPEN LONG',
                collateralRaw: Number(data.collateral || 0),
                collateralUsd: Number((risk && (risk.collUsd ?? null)) ?? null),
                // server-provided canonical values in SOL
                collateralSol: collateralSolFromServer,
                borrowedSol: borrowedSolFromServer,
                totalSol: totalSolFromServer,
                leverage: Number(data.leverage || 1),
                supplyGot: supplyVal,
                feesUsd: Number((risk && (risk.fees ?? null)) ?? null),
                createdAt: Date.now(),
                // include server-side position id when available so the UI can reference it (eg. to close)
                posId: json?.posId ?? null
              });

              // Now that the server returned OK and the DB write succeeded,
              // show a visible popup toast.
              toast({ title: 'Long opened', description: `Position ${json?.posId ?? ''}` });
              try { sonnerToast.success('Long opened', { description: `Position ${json?.posId ?? ''}` }); } catch { }
            } else {
              // If we couldn't determine uid, still inform user of success
              // based on server response (but this is outside the "data written" case).
              toast({ title: 'Long opened', description: `Position ${json?.posId ?? ''}` });
              try { sonnerToast.success('Long opened', { description: `Position ${json?.posId ?? ''}` }); } catch { }
            }
          } catch (e) {
            console.error('failed to write trade to firebase', e);
            // If DB write failed, surface this as an error to the user.
            toast({ title: 'Open long persisted failed', description: 'Trade saved on server but failed to persist to DB', variant: 'destructive' });
            try { sonnerToast.error('Failed to record trade to DB'); } catch { }
          }
        } catch (err) {
          console.error('open long error', err);
          toast({ title: 'Network error opening long', variant: 'destructive' });
          try { sonnerToast.error('Network error opening long'); } catch { }
        } finally {
          setIsProcessing(false);
        }
      })();
      return;
    }

    // Short orders are not implemented yet
    toast({ title: `Short order queued`, description: `${symbol} - ${orderType.toUpperCase()} - ${data.size} contracts` });
    try { sonnerToast.success(`Short order queued`, { description: `${symbol} - ${orderType.toUpperCase()} - ${data.size} contracts` }); } catch { }
  };

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => setIsLoggedIn(!!u));
    return () => unsub();
  }, []);

  // Listen to user's stored balance via Realtime DB so the UI updates live
  useEffect(() => {
    let mounted = true;
    let detach: (() => void) | null = null;

    const attachListener = async () => {
      try {
        const uid = auth.currentUser?.uid;
        if (!uid) {
          if (mounted) setUserBalance(null);
          return;
        }
        const db = getDatabase(firebaseApp as any);
        const r = fbRef(db, `users/${uid}/balance`);
        detach = onValue(r, (snap) => {
          const v = snap.val();
          const n = v == null ? null : (typeof v === 'string' ? Number(v) : Number(v));
          if (!mounted) return;
          setUserBalance(Number.isFinite(n) ? Number(n) : 0);
        }, (err) => {
          console.error('OrderForm balance listener error', err);
          if (mounted) setUserBalance(null);
        });
      } catch (e) {
        console.error('OrderForm attachListener error', e);
        if (mounted) setUserBalance(null);
      }
    };

    attachListener();
    const unsubAuth = onAuthStateChanged(auth, () => attachListener());

    return () => { mounted = false; try { unsubAuth(); } catch { } try { if (detach) detach(); } catch { } };
  }, []);

  const isDisabled = disabled || !isLoggedIn || isProcessing;
  const requiredSol = useMemo(() => {
    try {
      const c = Number(values.collateral ?? 0);
      const cur = collateralSymbol ? String(collateralSymbol).toUpperCase() : undefined;
      if (cur && ['USDC', 'USDT', 'USD'].includes(cur)) {
        const sp = solPriceProp ?? baseCurrencyPriceUsd ?? null;
        if (sp && Number.isFinite(Number(sp)) && Number(sp) > 0) return c / Number(sp);
        return null;
      }
      return Number.isFinite(c) ? c : null;
    } catch {
      return null;
    }
  }, [values.collateral, collateralSymbol, baseCurrencyPriceUsd, solPriceProp]);

  const insufficientFunds = requiredSol != null && userBalance != null && Number.isFinite(requiredSol) && Number.isFinite(userBalance) && userBalance < requiredSol;

  const longDisabled = isDisabled || insufficientFunds;

  const handleLongClick = () => {
    if (isDisabled) return; // already disabled due to auth/processing
    if (insufficientFunds) {
      // prominent feedback: sonner toast + console debug
      console.debug('[OrderForm] Open Long blocked - insufficient stored balance', { userBalance, requiredSol });
      try { sonnerToast.error('Insufficient stored balance', { description: 'Your stored balance is insufficient for the requested collateral. Open your profile to request funds.' }); } catch { }
      return;
    }
    submit('long');
  };
  const handleShortClick = () => {
    if (isDisabled) return;
    if (insufficientFunds) {
      console.debug('[OrderForm] Open Short blocked - insufficient stored balance', { userBalance, requiredSol });
      try { sonnerToast.error('Insufficient stored balance', { description: 'Your stored balance is insufficient for the requested collateral. Open your profile to request funds.' }); } catch { }
      return;
    }
    submit('short');
  };
  const collateralUsd = useMemo(() => {
    const c = values.collateral || 0;
    if (!c || c <= 0) return 0;
    if (normalizedCollateral === 'SOL') {
      const px = baseCurrencyPriceUsd ?? 0;
      if (px > 0) return c * px;
      return 0;
    }
    return c; // assume USD stable
  }, [values.collateral, normalizedCollateral, baseCurrencyPriceUsd]);

  const maxLeverage = useMemo(() => {
    const cap = capitalUsd ?? 0;
    if (cap <= 0 || collateralUsd <= 0) return 5;
    const raw = (cap / collateralUsd) - 1; // e.g., cap 1000, collateral 100 -> 9x
    const clamped = Math.max(1, Math.min(raw, 9));
    return clamped;
  }, [capitalUsd, collateralUsd]);

  useEffect(() => {
    const current = values.leverage;
    if (current > maxLeverage) {
      form.setValue("leverage", maxLeverage, { shouldDirty: true, shouldTouch: true });
    }
  }, [maxLeverage, form, values.leverage]);

  const riskPreview = useMemo(() => {
    const usd = (v: number | null | undefined) =>
      Number.isFinite(v ?? null)
        ? <FormatNumber value={v ?? 0} format="usd" />
        : <span className="text-muted-foreground">n/a</span>;
    const pct = (v: number | null | undefined) =>
      Number.isFinite(v ?? null)
        ? <FormatNumber value={v ?? 0} format="percent" />
        : <span className="text-muted-foreground">n/a</span>;
    const num = (v: number | null | undefined) =>
      Number.isFinite(v ?? null)
        ? <FormatNumber value={v ?? 0} format="number" />
        : <span className="text-muted-foreground">n/a</span>;

    if (vaultMode) {
      const entries: { label: string; value: React.ReactNode; hint?: string }[] = [
        { label: "Collateral (USD)", value: usd(risk.collUsd) },
        { label: "Leverage", value: `${values.leverage?.toFixed(1) ?? "n/a"}x` },
        { label: "Fees", value: usd(risk.fees) },
        { label: "Total Supply Bought", value: num(supplyGot ?? null) }
      ];
      return entries;
    }

    const entries: { label: string; value: React.ReactNode; hint?: string }[] = [
      { label: "Collateral", value: `${values.collateral ?? 0} ${collateralSuffix}` },
      { label: "Collateral (USD)", value: usd(risk.collUsd) },
      baseCurrencyPriceUsd != null ? { label: "Base Price", value: usd(baseCurrencyPriceUsd), hint: collateralSuffix === 'SOL' ? 'SOL/USD' : undefined } : null,
      { label: "Leverage", value: `${values.leverage?.toFixed(1) ?? "n/a"}x` },
      { label: "IMR", value: pct(risk.imr) },
      { label: "Notional", value: usd(risk.notional) },
      {
        label: "Est. Liq",
        value: (
          <span className="flex items-center gap-2">
            {usd(risk.liq)}
            <span className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">heuristic</span>
          </span>
        )
      },
      { label: "Fees", value: usd(risk.fees) },
      capitalUsd != null ? { label: "Vault Capital", value: usd(capitalUsd) } : null,
      Number.isFinite(maxLeverage) ? { label: "Max Leverage Cap", value: `${maxLeverage.toFixed(2)}x` } : null
    ].filter(Boolean) as { label: string; value: React.ReactNode; hint?: string }[];

    return entries;
  }, [values.collateral, values.leverage, collateralSuffix, risk.collUsd, risk.imr, risk.notional, risk.liq, risk.fees, baseCurrencyPriceUsd, capitalUsd, maxLeverage]);

  return (
    <div className="rounded-2xl border border-border/60 bg-panel/60 p-4">
      <Tabs value={orderType} onValueChange={(value) => setOrderType(value as "market" | "limit")}>
        <TabsList className="grid w-full grid-cols-2 bg-background/60">
          <TabsTrigger value="market">Market</TabsTrigger>
          <TabsTrigger value="limit">Limit</TabsTrigger>
        </TabsList>
        <form className="mt-4 space-y-4">
          <TabsContent value="market" className="space-y-4">
            <InputField
              label="Collateral"
              suffix={collateralSuffix}
              {...form.register("collateral", { valueAsNumber: true })}
            />
            {/* Balance hint shown near collateral field */}
            <BalanceHint
              userBalance={userBalance}
              collateralValue={form.getValues('collateral')}
              collateralSymbol={collateralSymbol}
              baseCurrencyPriceUsd={baseCurrencyPriceUsd}
              solPriceProp={solPriceProp}
              onProfileClick={() => router.push('/profile')}
            />
          </TabsContent>
          <TabsContent value="limit" className="space-y-4">
            <InputField
              label="Limit Price"
              suffix="USD"
              {...form.register("price", { valueAsNumber: true })}
            />
            <InputField
              label="Collateral"
              suffix={collateralSuffix}
              {...form.register("collateral", { valueAsNumber: true })}
            />
            <BalanceHint
              userBalance={userBalance}
              collateralValue={form.getValues('collateral')}
              collateralSymbol={collateralSymbol}
              baseCurrencyPriceUsd={baseCurrencyPriceUsd}
              solPriceProp={solPriceProp}
              onProfileClick={() => router.push('/profile')}
            />
          </TabsContent>
        </form>
      </Tabs>
      <div className="mt-4">
        <LeverageSlider
          value={values.leverage}
          onChange={(value) => form.setValue("leverage", globalThis.Number(value.toFixed(1)))}
          max={maxLeverage}
        />
      </div>
      <div className="mt-4">
        <InputField
          label="Size"
          suffix="CONTRACTS"
          {...form.register("size", { valueAsNumber: true })}
        />
      </div>
      <div className="mt-4 rounded-xl border border-border/60 bg-background/30 p-3 text-xs">
        <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.2em] text-muted-foreground">
          <span>Risk Preview</span>
          <span>calc</span>
        </div>
        <div className="mt-2 space-y-1 rounded-lg bg-background/60 p-2 font-mono text-[11px]">
          {riskPreview.map((entry) => (
            <div key={entry.label} className="flex items-center justify-between gap-3">
              <span className="text-muted-foreground">
                {entry.label}
                {entry.hint ? <span className="ml-1 text-[10px] uppercase tracking-[0.2em] text-muted-foreground/80">({entry.hint})</span> : null}
              </span>
              <span className="text-foreground">{entry.value}</span>
            </div>
          ))}
        </div>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3">
        <Button
          type="button"
          className={cn("bg-success text-black hover:bg-success/80", insufficientFunds ? 'opacity-60 cursor-not-allowed' : '')}
          disabled={isDisabled}
          title={insufficientFunds ? 'Insufficient stored balance' : undefined}
          onClick={handleLongClick}
        >
          {isProcessing ? (
            <span className="inline-flex items-center gap-2">
              <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none" aria-hidden>
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"></path>
              </svg>
              <span>Opening…</span>
            </span>
          ) : (
            'Open Long'
          )}
        </Button>
        <Button
          type="button"
          className={cn("bg-danger text-white hover:bg-danger/80", insufficientFunds ? 'opacity-60 cursor-not-allowed' : '')}
          disabled={isDisabled}
          title={insufficientFunds ? 'Insufficient stored balance' : undefined}
          onClick={handleShortClick}
        >
          Open Short
        </Button>
      </div>
      {isDisabled ? (
        <p className="mt-3 text-center text-xs text-danger-foreground/80">Connect your wallet to trade.</p>
      ) : insufficientFunds ? (
        <p className="mt-3 text-center text-xs text-danger-foreground/80">Your stored balance is insufficient for the requested collateral.</p>
      ) : null}
    </div>
  );
}

interface InputFieldProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  suffix?: string;
}

function InputField({ label, suffix, className, ...props }: InputFieldProps) {
  return (
    <label className="block text-xs font-medium text-muted-foreground">
      <span>{label}</span>
      <div className="mt-1 flex items-center rounded-xl border border-border/60 bg-background/30 px-3 py-2">
        <Input
          type="number"
          step="any"
          {...props}
          className={cn(
            "border-none bg-transparent p-0 text-sm font-semibold text-foreground focus-visible:ring-0",
            className
          )}
        />
        {suffix && <span className="text-[10px] uppercase tracking-[0.3em] text-muted-foreground">{suffix}</span>}
      </div>
    </label>
  );
}

interface BalanceHintProps {
  userBalance: number | null;
  collateralValue: number | string | undefined;
  collateralSymbol?: string | undefined;
  baseCurrencyPriceUsd?: number | null;
  solPriceProp?: number | null;
  onProfileClick?: () => void;
}

function BalanceHint({ userBalance, collateralValue, collateralSymbol, baseCurrencyPriceUsd, solPriceProp, onProfileClick }: BalanceHintProps) {
  // compute required collateral in SOL (best-effort)
  let requiredSol: number | null = null;
  try {
    const c = Number(collateralValue ?? 0);
    const cur = collateralSymbol ? collateralSymbol.toUpperCase() : undefined;
    if (cur && ['USDC', 'USDT', 'USD'].includes(cur)) {
      const sp = solPriceProp ?? baseCurrencyPriceUsd ?? null;
      if (sp && Number.isFinite(Number(sp)) && Number(sp) > 0) requiredSol = c / Number(sp);
      else requiredSol = null;
    } else {
      requiredSol = Number.isFinite(c) ? c : null;
    }
  } catch { requiredSol = null }

  const shortfall = (requiredSol != null && userBalance != null && Number.isFinite(requiredSol) && Number.isFinite(userBalance)) ? Math.max(0, requiredSol - userBalance) : 0;
  const formatSol = (v: number | null | undefined) => {
    const n = v == null ? 0 : Number(v);
    if (!Number.isFinite(n)) return '0';
    return n.toLocaleString(undefined, { maximumFractionDigits: 3, minimumFractionDigits: 0 });
  };

  return (
    <div className="mt-2 text-xs">
      <div className="text-muted-foreground">Balance: <span className="font-mono">{formatSol(userBalance)} SOL</span></div>
      {requiredSol != null && shortfall > 0 ? (
        <div className="mt-1 text-[12px] text-danger-foreground">
          Need <span className="font-mono">{formatSol(shortfall)} SOL</span> more — <button type="button" className="underline" onClick={onProfileClick}>Request funds</button>
        </div>
      ) : null}
    </div>
  );
}
