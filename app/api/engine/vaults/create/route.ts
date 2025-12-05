import { NextResponse } from 'next/server'
import * as engine from '../../../../../engine/engine'
import { CreateVaultPayload } from '../../../../../engine/schema'
import { verifyIdToken } from '../../../../../lib/firebaseAdmin'

export async function POST(req: Request) {
    try {
        const auth = req.headers.get('authorization') || ''
        if (!auth.startsWith('Bearer ')) return NextResponse.json({ error: 'missing token' }, { status: 401 })
        const idToken = auth.replace('Bearer ', '')
        const decoded = await verifyIdToken(idToken)
        const body = await req.json()
        const parsed = CreateVaultPayload.parse(body)
        // TODO: check if user is allowed to create vaults (creator/engine role). For now permit the calling user.
        // forward optional name and currency
        const res = await engine.createVault(parsed.mint, decoded.uid, parsed.params, parsed.name, parsed.currency)
        if (!res.ok) return NextResponse.json({ error: res.error }, { status: 400 })
        return NextResponse.json({ ok: true, vault: res.vault })
    } catch (err: any) {
        console.error('[API][ENGINE][VAULT_CREATE]', err)
        return NextResponse.json({ error: err.message || String(err) }, { status: 500 })
    }
}
