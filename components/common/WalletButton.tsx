
"use client";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { auth } from "@/src/lib/firebaseClient";
import {
  createUserWithEmailAndPassword,
  signOut as fbSignOut,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  type User,
} from "firebase/auth";
import { Lock, Wallet } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import BalanceButton from './BalanceButton';

export function WalletButton() {
  const [username, setUsername] = useState("");
  const [profileName, setProfileName] = useState("");
  const [user, setUser] = useState<User | null>(null);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [isSignup, setIsSignup] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const router = useRouter();

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => setUser(u));
    return () => unsub();
  }, []);

  // fetch stored username from our users/profile endpoint when signed in
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        if (!user) {
          if (mounted) setProfileName("");
          return;
        }
        const base = (typeof window !== 'undefined' && (window as any).__NEXT_DATA__?.env?.NEXT_PUBLIC_API_URL)
          ? (window as any).__NEXT_DATA__.env.NEXT_PUBLIC_API_URL
          : (process && (process.env as any).NEXT_PUBLIC_API_URL) || '';
        const url = base ? `${base.replace(/\/$/, '')}/api/users/profile?uid=${encodeURIComponent(user.uid)}` : `/api/users/profile?uid=${encodeURIComponent(user.uid)}`;
        const res = await fetch(url);
        if (!res.ok) return;
        const json = await res.json().catch(() => null);
        if (!mounted) return;
        const uname = json?.profile?.username ?? '';
        setProfileName(uname || '');
      } catch (e) {
        // ignore
      }
    })();
    return () => { mounted = false; };
  }, [user]);

  const handleSignIn = async () => {
    setError(null);
    setLoading(true);
    try {
      await signInWithEmailAndPassword(auth, username, password);
      setOpen(false);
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
      await createUserWithEmailAndPassword(auth, username, password);
      setOpen(false);
    } catch (err: any) {
      setError(err?.message ?? String(err));
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    try {
      await fbSignOut(auth);
      // reload to clear app state
      window.location.reload();
    } catch (err) {
      console.error("Sign out error", err);
    }
  };

  if (user) {
    return (
      <div className="flex items-center gap-3">
        <BalanceButton />

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="default" className="gap-2 font-medium">
              {profileName || user.displayName || user.email ? (
                <span className="truncate max-w-[120px]">{profileName || user.displayName || user.email}</span>
              ) : (
                <span>Account</span>
              )}
            </Button>
          </DropdownMenuTrigger>

          <DropdownMenuContent>
            <DropdownMenuItem onSelect={() => router.push('/profile')}>Profile</DropdownMenuItem>
            <DropdownMenuItem onSelect={handleLogout}>Logout</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    );
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Wallet className="h-4 w-4" />
            {/* Hide numeric balance when not signed in */}
          </div>
          <Button variant="default" className="gap-2 font-medium">
            <Lock className="h-4 w-4" />
            Login
          </Button>
        </div>
      </DialogTrigger>

      <DialogContent>
        <DialogHeader>
          <DialogTitle>{isSignup ? "Create an account" : "Sign in"}</DialogTitle>
          <DialogDescription>
            {isSignup ? "Sign up with an email and password." : "Sign in with your email and password."}
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-2 py-2">
          <label className="text-xs text-muted-foreground">Email</label>
          <Input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="you@example.com" type="email" />

          <label className="text-xs text-muted-foreground">Password</label>
          <Input value={password} onChange={(e) => setPassword(e.target.value)} placeholder={isSignup ? "Create a password" : "••••••••"} type="password" />

          {isSignup && (
            <>
              <label className="text-xs text-muted-foreground">Confirm password</label>
              <Input value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder="Confirm password" type="password" />
            </>
          )}
        </div>

        {error && <div className="text-xs text-rose-500 mb-2">{error}</div>}

        <DialogFooter>
          <div className="mr-auto text-sm flex items-center">
            <button className="text-primary underline" onClick={() => setIsSignup(!isSignup)} type="button">
              {isSignup ? "Already have an account? Sign in" : "Create account"}
            </button>
          </div>

          <DialogClose asChild>
            <Button variant="ghost">Cancel</Button>
          </DialogClose>

          <Button onClick={isSignup ? handleSignUp : handleSignIn} disabled={loading}>
            {loading ? (isSignup ? "Creating…" : "Signing in…") : (isSignup ? "Create account" : "Sign in")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default WalletButton;
