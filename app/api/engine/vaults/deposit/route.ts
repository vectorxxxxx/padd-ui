import { NextResponse } from 'next/server'
import * as engine from '../../../../../engine/engine'
import { DepositPayload } from '../../../../../engine/schema'
import { getAdminDb, verifyIdToken } from '../../../../../lib/firebaseAdmin'

export async function POST(req: Request) {
    try {
        const auth = req.headers.get('authorization') || ''
        if (!auth.startsWith('Bearer ')) return NextResponse.json({ error: 'missing token' }, { status: 401 })
        const idToken = auth.replace('Bearer ', '')
        const decoded = await verifyIdToken(idToken)
        const body = await req.json()
        const parsed = DepositPayload.parse(body)
        // must be creator of vault
        const snap = await getAdminDb().ref(`/vaults/${parsed.mint}`).get()
        const vault = snap.exists() ? snap.val() : null
        if (!vault) return NextResponse.json({ error: 'vault not found' }, { status: 404 })
        if (vault.creatorUid !== decoded.uid) return NextResponse.json({ error: 'not creator' }, { status: 403 })
        await engine.creatorDeposit(parsed.mint, parsed.amountSol, decoded.uid)
        return NextResponse.json({ ok: true })
    } catch (err: any) {
        console.error('[API][ENGINE][VAULT_DEPOSIT]', err)
        return NextResponse.json({ error: err.message || String(err) }, { status: 500 })
    }
}
