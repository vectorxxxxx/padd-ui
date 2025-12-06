import { NextResponse } from 'next/server'
import * as engine from '../../../../../engine/engine'
import { verifyIdToken } from '../../../../../lib/firebaseAdmin'

export async function POST(req: Request) {
    try {
        const auth = req.headers.get('authorization') || ''
        if (!auth.startsWith('Bearer ')) return NextResponse.json({ error: 'missing token' }, { status: 401 })
        const idToken = auth.replace('Bearer ', '')
        const decoded = await verifyIdToken(idToken)
        const body = await req.json()
        const { mint, amountSol, feeKeepPct } = body ?? {}
        if (!mint || typeof amountSol !== 'number' || amountSol <= 0) return NextResponse.json({ error: 'invalid_payload' }, { status: 400 })

        // Allow any authenticated user to contribute (not just creator)
        await engine.contributorDeposit(mint, amountSol, decoded.uid, { feeKeepPct: typeof feeKeepPct === 'number' ? feeKeepPct : undefined })
        return NextResponse.json({ ok: true })
    } catch (err: any) {
        console.error('[API][ENGINE][VAULT_CONTRIBUTE]', err)
        return NextResponse.json({ error: err.message || String(err) }, { status: 500 })
    }
}
