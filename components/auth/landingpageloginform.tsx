"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { auth } from "@/src/lib/firebaseClient";
import { createUserWithEmailAndPassword, signInWithEmailAndPassword } from "firebase/auth";
import { X } from "lucide-react";
import { useState } from "react";

type Props = {
    onClose?: () => void;
};

export default function LandingPageLoginForm({ onClose }: Props) {
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [confirm, setConfirm] = useState("");
    const [isSignup, setIsSignup] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const handleSignIn = async () => {
        setError(null);
        setLoading(true);
        try {
            await signInWithEmailAndPassword(auth, email, password);
            if (onClose) onClose();
        } catch (err: any) {
            setError(err?.message ?? String(err));
        } finally {
            setLoading(false);
        }
    };

    const handleSignUp = async () => {
        setError(null);
        if (password !== confirm) {
            setError("Passwords do not match");
            return;
        }
        setLoading(true);
        try {
            await createUserWithEmailAndPassword(auth, email, password);
            if (onClose) onClose();
        } catch (err: any) {
            setError(err?.message ?? String(err));
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="w-full h-full p-6 flex items-center justify-center">
            <div className="relative w-full max-w-lg px-6">
                {onClose && (
                    <button
                        aria-label="Close login"
                        onClick={onClose}
                        className="absolute right-6 top-6 rounded-full p-2 text-muted-foreground hover:text-foreground"
                    >
                        <X className="h-5 w-5" />
                    </button>
                )}

                <div className="bg-[#141414] backdrop-blur-md rounded-2xl p-8 shadow-xl text-foreground">
                    <div className="max-w-md">
                        <div className="mb-4">
                            <h2 className="text-3xl font-semibold leading-tight">Welcome back</h2>
                            <p className="text-sm text-muted-foreground mt-2">Sign in to continue to PADD. Use your wallet or existing account to get started.</p>
                        </div>

                        <div className="space-y-4">
                            <div className="grid gap-2">
                                <label className="text-xs text-muted-foreground">Email</label>
                                <Input value={email} onChange={(e) => setEmail((e.target as HTMLInputElement).value)} placeholder="you@example.com" type="email" />

                                <label className="text-xs text-muted-foreground">Password</label>
                                <Input value={password} onChange={(e) => setPassword((e.target as HTMLInputElement).value)} placeholder={isSignup ? "Create a password" : "••••••••"} type="password" />

                                {isSignup && (
                                    <>
                                        <label className="text-xs text-muted-foreground">Confirm password</label>
                                        <Input value={confirm} onChange={(e) => setConfirm((e.target as HTMLInputElement).value)} placeholder="Confirm password" type="password" />
                                    </>
                                )}
                            </div>

                            {error && <div className="text-xs text-rose-500">{error}</div>}

                            <div className="flex items-center gap-3">
                                <Button onClick={isSignup ? handleSignUp : handleSignIn} disabled={loading} className="px-6 py-2">
                                    {loading ? (isSignup ? "Creating…" : "Signing in…") : (isSignup ? "Create account" : "Sign in")}
                                </Button>

                                <button className="text-sm text-primary underline" onClick={() => setIsSignup(!isSignup)} type="button">
                                    {isSignup ? "Already have an account? Sign in" : "Create account"}
                                </button>
                            </div>

                            <div className="text-xs text-muted-foreground">
                                By signing in you agree to our terms and privacy policy.
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
