import type { NextRequest } from "next/server";

export async function POST(_req: NextRequest) {
    // Clear the session cookie
    const cookie = `session=; HttpOnly; Path=/; Max-Age=0; SameSite=Lax`;
    return new Response(JSON.stringify({ status: "ok" }), {
        status: 200,
        headers: {
            "Set-Cookie": cookie,
            "Content-Type": "application/json",
        },
    });
}
