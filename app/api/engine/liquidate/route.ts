import { NextResponse } from 'next/server'
import * as engine from '../../../../engine/engine'
import { LiquidatePayload } from '../../../../engine/schema'
import { verifyIdToken } from '../../../../lib/firebaseAdmin'

export async function POST(req: Request) {
    try {
        const auth = req.headers.get('authorization') || ''
        if (!auth.startsWith('Bearer ')) return NextResponse.json({ error: 'missing token' }, { status: 401 })
        const idToken = auth.replace('Bearer ', '')
        const decoded = await verifyIdToken(idToken)
        const body = await req.json()
        const parsed = LiquidatePayload.parse(body)
        // TODO: check if decoded.uid is in engine/keeper role; for now allow any verified caller.
        // perform single liquidation for the provided pos
        await engine.closeLong(parsed.uid, parsed.mint, parsed.posId, { liquidated: true })
        return NextResponse.json({ ok: true })
    } catch (err: any) {
        console.error('[API][ENGINE][LIQUIDATE]', err)
        return NextResponse.json({ error: err.message || String(err) }, { status: 500 })
    }
}
