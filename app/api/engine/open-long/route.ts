import { NextResponse } from 'next/server'
import { z } from 'zod'
import * as engine from '../../../../engine/engine'
import { OpenLongPayload } from '../../../../engine/schema'
import { transactionWithReadGuard } from '../../../../lib/balanceTx'
import { getAdminDb, verifyIdToken } from '../../../../lib/firebaseAdmin'

export async function POST(req: Request) {
    try {
        const auth = req.headers.get('authorization') || ''
        if (!auth.startsWith('Bearer ')) return NextResponse.json({ error: 'missing token' }, { status: 401 })
        const idToken = auth.replace('Bearer ', '')
        const decoded = await verifyIdToken(idToken)
        const rawBody = await req.json()

        // Accept either `collateral` or `collateralSol` from frontend payloads.
        const normalizedBody: any = { ...rawBody }
        if (normalizedBody.collateral == null && normalizedBody.collateralSol != null) {
            normalizedBody.collateral = normalizedBody.collateralSol
        }

        // Frontend sends a small/simple payload. Support both human-readable
        // `leverage` (e.g. 3) and `leverageBps` (legacy scaled ints), and
        // accept `collateral` together with an optional `collateralCurrency`.
        const Incoming = z.object({
            mint: z.string().min(1),
            collateral: z.number().positive(),
            collateralCurrency: z.string().optional(), // e.g. 'SOL' | 'USDC' | 'USDT'
            // prefer explicit human leverage (3 => 3x), or allow bps
            leverage: z.number().optional(),
            leverageBps: z.number().int().optional(),
        })

        const parsed = Incoming.parse(normalizedBody)

        // Determine leverageBps (engine expects basis points where 10000 => 1x)
        let leverageBps: number | null = null
        if (parsed.leverage != null) {
            const lev = Number(parsed.leverage)
            if (!Number.isFinite(lev) || lev < 1) throw new Error('invalid leverage')
            leverageBps = Math.round(lev * 10000)
        } else if (parsed.leverageBps != null) {
            leverageBps = parsed.leverageBps
            // Handle legacy frontend scale (e.g. 3000 for 3x)
            if (leverageBps > 0 && leverageBps < 10000) {
                console.info('[API][ENGINE][OPEN_LONG] converting legacy leverageBps', leverageBps, '->', leverageBps * 10)
                leverageBps = Math.round(leverageBps * 10)
            }
        }
        if (leverageBps == null) throw new Error('missing leverage')

        // Resolve collateral -> collateralSol. If client provided explicit currency use it,
        // otherwise attempt to infer from the vault definition stored in DB.
        const mint = parsed.mint
        const db = getAdminDb()
        const vaultSnap = await db.ref(`/vaults/${mint}`).get()
        const vault = vaultSnap.exists() ? vaultSnap.val() : null
        const vaultCurrency = (vault && vault.currency) ? String(vault.currency).toUpperCase() : undefined

        const collCurt = parsed.collateralCurrency ? String(parsed.collateralCurrency).toUpperCase() : vaultCurrency

        // If the frontend provides price information, prefer those values so
        // the server doesn't have to fetch price cache (frontend already fetched them).
        const entryPriceUsd = (rawBody.entryPriceUsd ?? rawBody.priceUsd ?? rawBody.tokenPriceUsd) as number | undefined
        const solPriceUsd = (rawBody.solPriceUsd ?? rawBody.wsolPriceUsd ?? rawBody.wsolPrice) as number | undefined

        let collateralSol: number
        if (collCurt && ['USDC', 'USDT', 'USD'].includes(collCurt)) {
            // If frontend provided solPriceUsd use it, otherwise fallback to DB
            const sp = solPriceUsd != null ? Number(solPriceUsd) : (await db.ref(`/price_cache/WSOL_MINT`).get()).val()?.priceUsd
            if (!sp || sp <= 0) throw new Error('prices unavailable')
            collateralSol = Number(parsed.collateral) / sp
        } else {
            // default: treat collateral as SOL
            collateralSol = Number(parsed.collateral)
        }

        // Validate final payload against engine schema
        const validated = OpenLongPayload.parse({ mint, collateralSol, leverageBps })

        // Check user's balance in DB and atomically subtract the required collateral
        const balanceRef = db.ref(`/users/${decoded.uid}/balance`)
        const deduct = Number(validated.collateralSol || 0)

        // Debug: read and log current balance before attempting reservation
        try {
            const snapBefore = await balanceRef.get()
            const beforeVal = snapBefore.exists() ? snapBefore.val() : null
            console.info('[API][ENGINE][OPEN_LONG] reserve attempt', { uid: decoded.uid, deduct, balanceBefore: beforeVal })
        } catch (e) {
            console.warn('[API][ENGINE][OPEN_LONG] failed reading balance before reserve', e)
        }
        if (!Number.isFinite(deduct) || deduct <= 0) {
            return NextResponse.json({ error: 'invalid_collateral' }, { status: 400 })
        }

        // CAS-style reservation loop for production safety: read -> transaction that verifies read value
        let reserved = false
        let lastBalanceSeen: any = null
        for (let attempt = 0; attempt < 6 && !reserved; attempt++) {
            const snap = await balanceRef.get()
            const raw = snap.exists() ? snap.val() : null
            lastBalanceSeen = raw
            const parsedBalance = (typeof raw === 'string') ? parseFloat(raw) : (typeof raw === 'number' ? raw : null)

            console.info('[API][ENGINE][OPEN_LONG] reserve attempt read', { attempt, uid: decoded.uid, raw, parsed: parsedBalance, deduct })

            if (parsedBalance == null || !Number.isFinite(parsedBalance) || parsedBalance < deduct) {
                // insufficient funds
                console.info('[API][ENGINE][OPEN_LONG] reserve aborted, currentBalance after abort', { uid: decoded.uid, currentBalance: parsedBalance })
                return NextResponse.json({ error: 'insufficient_balance', message: 'Insufficient balance', currentBalance: parsedBalance }, { status: 400 })
            }

            // attempt transaction that deducts based on the callback's current value
            const txRes = await balanceRef.transaction((current: any) => {
                try { console.info('[API][ENGINE][OPEN_LONG] tx.callback invoked', { attempt, uid: decoded.uid, rawCurrent: current }) } catch (e) { }

                let cur: number | null = null
                if (current == null) cur = null
                else if (typeof current === 'string') {
                    const n = parseFloat(current)
                    cur = Number.isFinite(n) ? n : null
                } else if (typeof current === 'number') cur = current
                else if (typeof current === 'object' && current != null) {
                    if (typeof (current as any).value === 'number') cur = (current as any).value
                    else if (typeof (current as any).value === 'string') {
                        const n = parseFloat((current as any).value)
                        cur = Number.isFinite(n) ? n : null
                    } else {
                        const n = Number(current as any)
                        cur = Number.isFinite(n) ? n : null
                    }
                } else cur = null

                // If the callback received null/non-coercible but we had a recent read (`parsed`),
                // use that as a guarded fallback. This addresses cases where callbacks receive
                // non-primitive `current` (null) even though a prior read returned a numeric value.
                let usedFallback = false
                if ((cur === null || !Number.isFinite(cur)) && Number.isFinite(parsedBalance)) {
                    cur = parsedBalance
                    usedFallback = true
                }

                try { if (usedFallback) console.info('[API][ENGINE][OPEN_LONG] tx.callback using read-fallback', { attempt, uid: decoded.uid, fallbackVal: cur }) } catch (e) { }

                if (cur == null || !Number.isFinite(cur) || cur < deduct) return undefined
                return cur - deduct
            }, undefined, false)

            const committed = !!(txRes && (txRes as any).committed)
            const snapAfterVal = (txRes && (txRes as any).snapshot && typeof (txRes as any).snapshot.val === 'function') ? (txRes as any).snapshot.val() : null
            console.info('[API][ENGINE][OPEN_LONG] reserve tx result', { attempt, uid: decoded.uid, committed, snapAfterVal })

            if (committed) {
                reserved = true
                console.info('[API][ENGINE][OPEN_LONG] reserve transaction committed', { uid: decoded.uid })
                break
            }

            // small backoff before retry
            await new Promise(r => setTimeout(r, 50 * (attempt + 1)))
        }

        if (!reserved) {
            // final read to report current balance
            const finalSnap = await balanceRef.get()
            const finalVal = finalSnap.exists() ? finalSnap.val() : null
            return NextResponse.json({ error: 'insufficient_balance', message: 'Insufficient balance', currentBalance: finalVal }, { status: 400 })
        }

        // Balance reserved; call engine to open position. If engine fails, refund the user.
        try {
            const res: any = await engine.openLong(decoded.uid, validated.mint, validated.collateralSol, validated.leverageBps, { entryPriceUsd: entryPriceUsd != null ? Number(entryPriceUsd) : undefined, solPriceUsd: solPriceUsd != null ? Number(solPriceUsd) : undefined, rawFrontend: rawBody })
            if (!res.ok) {
                // attempt refund using shared CAS helper
                try {
                    const refundTx = await transactionWithReadGuard(balanceRef, (cur: number) => cur + deduct, { attempts: 6, backoffMs: 50, tag: 'refund_open_long' })
                    if (!refundTx || !(refundTx as any).committed) {
                        console.error('[API][ENGINE][OPEN_LONG] refund transaction not committed')
                    }
                } catch (e) {
                    console.error('[API][ENGINE][OPEN_LONG] refund failed', e)
                }
                return NextResponse.json({ error: res.error || 'engine_error' }, { status: 400 })
            }
            return NextResponse.json({ ok: true, posId: res.posId, derived: res.position })
        } catch (e: any) {
            // engine threw; refund and propagate
            try {
                const refundTx = await transactionWithReadGuard(balanceRef, (cur: number) => cur + deduct, { attempts: 6, backoffMs: 50, tag: 'refund_open_long_after_error' })
                if (!refundTx || !(refundTx as any).committed) {
                    console.error('[API][ENGINE][OPEN_LONG] refund transaction not committed after engine error')
                }
            } catch (ee) {
                console.error('[API][ENGINE][OPEN_LONG] refund failed after engine error', ee)
            }
            throw e
        }
    } catch (err: any) {
        console.error('[API][ENGINE][OPEN_LONG]', err)
        // Map known engine errors to clearer HTTP statuses to help client UX
        const msg = err?.message || String(err)
        if (msg) {
            const l = msg.toLowerCase()
            if (l.includes('prices unavailable')) {
                return NextResponse.json({ error: 'prices_unavailable', message: 'Price data unavailable; try again later' }, { status: 503 })
            }
            if (l.includes('insufficient vault capital')) {
                return NextResponse.json({ error: 'insufficient_vault_capital', message: 'Vault has insufficient available capital to open this trade' }, { status: 409 })
            }
            if (l.includes('invalid leverage') || l.includes('missing leverage')) {
                return NextResponse.json({ error: 'invalid_payload', message: msg }, { status: 400 })
            }
        }
        return NextResponse.json({ error: msg }, { status: 500 })
    }
}
