"use client";

import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface CollateralPanelProps {
  balance: number;
}

export function CollateralPanel({ balance }: CollateralPanelProps) {
  const [amount, setAmount] = useState("");

  const handleAction = (type: "deposit" | "withdraw") => {
    toast.message(`Collateral ${type}`, { description: `${amount || "0"} SOL` });
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        localStorage.removeItem('finalCollateral');
        localStorage.removeItem('collateral');
      }
    } catch (e) {
      // ignore
    }
    setAmount("");
  };

  return (
    <div className="rounded-2xl border border-border/60 bg-panel/60 p-4">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-muted-foreground">Vault Collateral</p>
          <p className="text-2xl font-semibold text-foreground">{balance.toFixed(2)} SOL</p>
        </div>
        <span className="rounded-full border border-border/60 px-3 py-1 text-xs uppercase tracking-[0.3em] text-muted-foreground">
          SOL
        </span>
      </div>
      <label className="mt-4 block text-xs font-medium text-muted-foreground">
        Amount
        <Input
          value={amount}
          onChange={(event) => {
            const v = event.target.value;
            setAmount(v);
            try {
              if (typeof window !== 'undefined' && window.localStorage) {
                // write both variants the debug card checks for
                localStorage.setItem('finalCollateral', String(v));
                localStorage.setItem('collateral', String(v));
              }
            } catch (e) {
              // ignore
            }
          }}
          className="mt-2 border-border/70 bg-background/40"
          placeholder="0.00"
        />
      </label>
      <div className="mt-4 grid grid-cols-2 gap-3">
        <Button type="button" variant="outline" onClick={() => handleAction("deposit")}>
          Deposit
        </Button>
        <Button type="button" variant="outline" onClick={() => handleAction("withdraw")}>
          Withdraw
        </Button>
      </div>
    </div>
  );
}
