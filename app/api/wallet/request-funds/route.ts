import { getAdminDb } from '@/lib/firebaseAdmin'
import { NextResponse } from 'next/server'
import { transactionWithReadGuard } from '../../../../lib/balanceTx'

export async function POST(req: Request) {
    try {
        // Accept plain uid in body (same pattern as /api/users/change)
        const body = await req.json().catch(() => ({} as any))
        const uid = String(body?.uid ?? '').trim()
        if (!uid) {
            return NextResponse.json({ ok: false, reason: 'missing_uid' }, { status: 400 })
        }

        const db = getAdminDb()
        const balanceRef = db.ref(`/users/${uid}/balance`)

        // Atomically increment balance by 10 (assume stored in SOL)
        // Enforce a max cap of 20 SOL.
        const MAX_BAL = 20
        const INCREMENT = 10

        const result = await transactionWithReadGuard(balanceRef, (cur: number) => {
            if (cur >= MAX_BAL) return undefined
            return Math.min(cur + INCREMENT, MAX_BAL)
        }, { attempts: 6, backoffMs: 50, tag: 'request_funds' })

        // If the transaction did not commit, it means we aborted due to max cap
        if (!result || !(result as any).committed) {
            // read the current balance to return to client
            const snap = await balanceRef.get()
            const currentBalance = snap?.val() ?? null
            return NextResponse.json({ ok: false, reason: 'max_reached', currentBalance }, { status: 400 })
        }

        const newBalance = (result as any).snapshot?.val() ?? null
        return NextResponse.json({ ok: true, newBalance })
    } catch (err: any) {
        console.error('/api/wallet/request-funds error', err)
        return NextResponse.json({ ok: false, reason: 'server_error', error: String(err?.message ?? err) }, { status: 500 })
    }
}
