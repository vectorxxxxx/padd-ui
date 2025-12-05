import admin from "@/lib/firebaseAdmin";

import type { NextRequest } from "next/server";

export async function POST(req: NextRequest) {
    try {
        const body = await req.json();
        const idToken = body.idToken;
        if (!idToken) return new Response(JSON.stringify({ error: "Missing idToken" }), { status: 400 });

        // Set session expiration to 5 days
        const expiresIn = 60 * 60 * 24 * 5 * 1000; // ms
        const sessionCookie = await admin.auth().createSessionCookie(idToken, { expiresIn });

        const secure = process.env.NODE_ENV === "production";
        const maxAge = Math.floor(expiresIn / 1000);
        const cookie = `session=${sessionCookie}; HttpOnly; Path=/; Max-Age=${maxAge}; ${secure ? "Secure;" : ""} SameSite=Lax`;

        return new Response(JSON.stringify({ status: "ok" }), {
            status: 200,
            headers: {
                "Set-Cookie": cookie,
                "Content-Type": "application/json",
            },
        });
    } catch (err: any) {
        console.error("/api/auth/session error", err);
        return new Response(JSON.stringify({ error: String(err?.message ?? err) }), { status: 500 });
    }
}
