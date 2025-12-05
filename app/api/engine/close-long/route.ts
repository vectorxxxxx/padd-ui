import { NextResponse } from 'next/server'
import { CloseLongPayload } from '../../../../engine/schema'

export async function POST(req: Request) {
    try {
        const auth = req.headers.get('authorization') || ''
        if (!auth.startsWith('Bearer ')) return NextResponse.json({ error: 'missing token' }, { status: 401 })
        const idToken = auth.replace('Bearer ', '')

        const body = await req.json()
        const parsed = CloseLongPayload.parse(body)

        // Proxy the authenticated request to the Express server close endpoint so the server
        // remains the single source of truth for SOL/mark prices and close logic.
        const base = (process && (process.env as any).NEXT_PUBLIC_API_URL) ? (process.env as any).NEXT_PUBLIC_API_URL : 'http://localhost:5000'
        const url = `${String(base).replace(/\/$/, '')}/api/engine/close-long`

        const res = await fetch(url, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${idToken}`,
            },
            body: JSON.stringify({ mint: parsed.mint, posId: parsed.posId })
        })

        const json = await res.json().catch(() => null)
        if (!res.ok) {
            return NextResponse.json(json || { error: `upstream HTTP ${res.status}` }, { status: res.status })
        }
        return NextResponse.json(json || { ok: true })
    } catch (err: any) {
        console.error('[API][ENGINE][CLOSE_LONG][PROXY]', err)
        return NextResponse.json({ error: err.message || String(err) }, { status: 500 })
    }
}
