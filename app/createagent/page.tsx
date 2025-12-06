"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export default function CreateAgentPage() {
    const router = useRouter();
    const [name, setName] = useState("");
    const [description, setDescription] = useState("");
    const [loading, setLoading] = useState(false);

    const onSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        try {
            // Placeholder: no server endpoint yet. Replace with real API when available.
            // Simulate creation delay
            await new Promise((res) => setTimeout(res, 600));
            // After create, navigate to agents list or details page (adjust as needed)
            router.push("/agents");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen flex items-center justify-center p-8">
            <div className="w-full max-w-xl rounded-lg border border-border/60 bg-card p-8">
                <h1 className="text-2xl font-semibold mb-4">Create Agent</h1>
                <p className="text-sm text-muted-foreground mb-6">Create a new agent. This page is a placeholder — wire it to your backend to persist agents.</p>

                <form onSubmit={onSubmit} className="space-y-4">
                    <div>
                        <label className="block text-sm font-medium text-foreground mb-1">Name</label>
                        <input value={name} onChange={(e) => setName(e.target.value)} className="w-full rounded-md border px-3 py-2" placeholder="Agent name" />
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-foreground mb-1">Description</label>
                        <textarea value={description} onChange={(e) => setDescription(e.target.value)} className="w-full rounded-md border px-3 py-2" placeholder="Short description" rows={4} />
                    </div>

                    <div className="flex items-center gap-3">
                        <button type="submit" disabled={loading} className="rounded-md bg-primary px-4 py-2 font-semibold text-background">
                            {loading ? "Creating…" : "Create Agent"}
                        </button>
                        <button type="button" onClick={() => router.back()} className="rounded-md border px-4 py-2">
                            Cancel
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
