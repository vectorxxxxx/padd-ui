"use client";

import WalletButton from "@/components/common/WalletButton";
import { X } from "lucide-react";

type Props = {
    onClose: () => void;
};

export default function HomeLoginForm({ onClose }: Props) {
    return (
        <div className="w-full h-full p-6">
            {/* Inline form — no boxed card, content sits directly in the right pane */}
            <div className="relative w-full max-w-xl px-6">
                <button
                    aria-label="Close login"
                    onClick={onClose}
                    className="absolute right-0 top-0 rounded-full p-2 text-muted-foreground hover:text-foreground"
                >
                    <X className="h-5 w-5" />
                </button>

                <div className="max-w-md">
                    <h2 className="text-3xl font-semibold mb-2 text-foreground">Welcome back</h2>
                    <p className="text-sm text-muted-foreground mb-6">Sign in to continue to PADD. Use your wallet or existing account to get started.</p>

                    <div className="space-y-4">
                        {/* Primary wallet-based login — inline button */}
                        <div>
                            <WalletButton />
                        </div>

                        <div className="text-xs text-muted-foreground">
                            By signing in you agree to our terms and privacy policy.
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
