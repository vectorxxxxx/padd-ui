import { v4 as uuidv4 } from 'uuid'
import { getAdminDb } from '../lib/firebaseAdmin'
// transaction retry utilities used by other modules; CAS-style loops used here instead
import { coerceNum, transactionWithReadGuard } from '../lib/balanceTx'
import { calculateFeesUsdToSol, distributeFeeProRataSol, loadVaultComposition } from './fees'
import * as math from './math'

const TAG = '[ENGINE]'

function now() {
    return Date.now()
}



export async function createVault(mint: string, creatorUid: string, params: any, name?: string, currency?: string) {
    const path = `/vaults/${mint}`
    const snap = await getAdminDb().ref(path).get()
    if (snap.exists()) {
        return { ok: false, error: 'Vault exists' }
    }
    const data: any = {
        tokenMint: mint,
        creatorUid,
        tvlSol: 0,
        totalBorrowsSol: 0,
        pendingFeesSol: 0,
        params,
        status: 'ACTIVE',
        utilBps: 0,
        updatedAt: now(),
    }
    if (currency) data.currency = currency
    if (name) data.name = name
    // Ensure fee params exist with sensible defaults
    data.params = data.params || {}
    data.params.openFeeBps = (data.params.openFeeBps != null) ? data.params.openFeeBps : 10
    data.params.closeFeeBps = (data.params.closeFeeBps != null) ? data.params.closeFeeBps : 10
    data.params.ownerKeepPct = (data.params.ownerKeepPct != null) ? data.params.ownerKeepPct : 0.6
    data.params.vaultSharePct = (data.params.vaultSharePct != null) ? data.params.vaultSharePct : 0.7

    await getAdminDb().ref(path).set(data)
    console.info(TAG, 'createVault', mint, creatorUid, { name, currency })
    return { ok: true, vault: data }
}

export async function creatorDeposit(mint: string, amountSol: number, creatorUid: string) {
    const path = `/vaults/${mint}`
    const snap = await getAdminDb().ref(path).get()
    if (!snap.exists()) throw new Error('Vault not found')
    const v = snap.val()
    if (v.creatorUid !== creatorUid) throw new Error('not creator')
    const updates: Record<string, any> = {}
    updates[`${path}/tvlSol`] = (v.tvlSol || 0) + amountSol
    updates[`${path}/updatedAt`] = now()
    // Track composition.creator.sol so fee distributions know creator capital
    const compCreatorPath = `${path}/composition/creator`
    const prevCreatorSol = (v.composition && v.composition.creator && typeof v.composition.creator.sol === 'number') ? v.composition.creator.sol : 0
    updates[compCreatorPath] = { uid: creatorUid, sol: prevCreatorSol + amountSol }
    // trade record
    const eventId = uuidv4()
    updates[`/trades/${mint}/${eventId}`] = {
        uid: creatorUid,
        type: 'DEPOSIT',
        amount: amountSol,
        priceUsd: null,
        pnlSol: null,
        ts: now(),
    }
    await getAdminDb().ref().update(updates)
    return { ok: true }
}

export async function contributorDeposit(mint: string, amountSol: number, uid: string, opts?: { feeKeepPct?: number }) {
    const path = `/vaults/${mint}`
    const snap = await getAdminDb().ref(path).get()
    if (!snap.exists()) throw new Error('Vault not found')
    const v = snap.val()

    const updates: Record<string, any> = {}
    updates[`${path}/tvlSol`] = (v.tvlSol || 0) + amountSol
    updates[`${path}/updatedAt`] = now()

    // update or create contributor composition record
    const contribPath = `${path}/composition/contributors/${uid}`
    const prev = (v.composition && v.composition.contributors && v.composition.contributors[uid] && typeof v.composition.contributors[uid].sol === 'number') ? v.composition.contributors[uid].sol : 0
    const prevKeep = (v.composition && v.composition.contributors && v.composition.contributors[uid] && typeof v.composition.contributors[uid].keepPct === 'number') ? v.composition.contributors[uid].keepPct : undefined
    const keepPct = (typeof opts?.feeKeepPct === 'number') ? opts!.feeKeepPct : (typeof prevKeep === 'number' ? prevKeep : 0.6)
    updates[contribPath] = { uid, sol: prev + amountSol, keepPct }

    // trade record
    const eventId = uuidv4()
    updates[`/trades/${mint}/${eventId}`] = {
        uid,
        type: 'CONTRIBUTOR_DEPOSIT',
        amount: amountSol,
        priceUsd: null,
        pnlSol: null,
        ts: now(),
    }
    await getAdminDb().ref().update(updates)
    return { ok: true }
}

export async function openLong(uid: string, mint: string, collateralSol: number, leverageBps: number, opts?: { entryPriceUsd?: number, solPriceUsd?: number, rawFrontend?: any }) {
    // Allow caller to provide price overrides (frontend can send current prices).
    let price: number | null = opts && typeof opts.entryPriceUsd === 'number' ? opts.entryPriceUsd : null
    let solPrice: number | null = opts && typeof opts.solPriceUsd === 'number' ? opts.solPriceUsd : null

    if (price == null || solPrice == null) {
        const priceSnap = await getAdminDb().ref(`/price_cache/${mint}`).get()
        const solSnap = await getAdminDb().ref(`/price_cache/WSOL_MINT`).get()
        if (price == null) price = priceSnap.exists() ? priceSnap.val().priceUsd : null
        if (solPrice == null) solPrice = solSnap.exists() ? solSnap.val().priceUsd : null
    }
    if (!price || !solPrice) throw new Error('prices unavailable')
    // Sanity checks: ensure prices are positive and reasonable to avoid unit mismatches
    if (typeof price !== 'number' || !Number.isFinite(price) || price <= 0) {
        console.error(TAG, 'invalid token price from cache', { mint, price })
        throw new Error('invalid_price')
    }
    if (typeof solPrice !== 'number' || !Number.isFinite(solPrice) || solPrice <= 0) {
        console.error(TAG, 'invalid sol price from cache', { solPrice })
        throw new Error('invalid_sol_price')
    }
    const borrowSol = math.computeBorrowSol(collateralSol, leverageBps)
    const sizeToken = math.computeSizeToken(collateralSol, borrowSol, solPrice, price)

    // Defensive checks: size must be finite and not absurdly large (likely due to unit mismatch)
    if (!Number.isFinite(sizeToken) || sizeToken <= 0 || sizeToken > 1e9) {
        console.error(TAG, 'computed invalid sizeToken', { collateralSol, borrowSol, solPrice, price, sizeToken })
        throw new Error('invalid_size_computed')
    }
    const posId = uuidv4()
    const entryPriceUsd = price
    const entryTs = now()
    const interestAprBps = 1000 // example flat APR 10%

    const position = {
        side: 'LONG',
        collateralSol,
        borrowSol,
        sizeToken,
        entryPriceUsd,
        entryTs,
        debtAprBps: interestAprBps,
        status: 'OPEN',
        lastMarkUsd: price,
        unrealizedPnlSol: 0,
    }
    // Convert borrowed SOL to USD (useful for updating TVL in USD fields)
    const borrowUsd = borrowSol * solPrice

    // Use a transaction to atomically check available capital and
    // increment `totalBorrowsSol` and decrement `tvlSol`/`tvlUsd` so
    // concurrent opens don't oversubscribe and TVL stays consistent.
    const vaultRef = getAdminDb().ref(`/vaults/${mint}`)
    const txResult = await vaultRef.transaction((v: any) => {
        if (v == null) return v
        const tvlSol = v.tvlSol || 0
        const prevBorrows = v.totalBorrowsSol || 0
        const available = tvlSol - prevBorrows
        // If insufficient available capital, abort the transaction by returning undefined
        if (available < borrowSol) {
            return
        }
        // increment totalBorrowsSol
        v.totalBorrowsSol = prevBorrows + borrowSol
        // decrement tvlSol by borrowed SOL
        v.tvlSol = tvlSol - borrowSol
        // if a USD TVL field exists, decrement it by borrowUsd
        if (typeof v.tvlUsd === 'number') {
            v.tvlUsd = Math.max(0, (v.tvlUsd || 0) - borrowUsd)
        }
        // also adjust generic `tvl` if present and numeric
        if (typeof v.tvl === 'number') {
            v.tvl = Math.max(0, (v.tvl || 0) - borrowUsd)
        }
        v.updatedAt = now()
        return v
    }, undefined, false)

    if (!txResult.committed) {
        throw new Error('insufficient vault capital')
    }

    // Prepare a tradeId early so we can reference it in ledger entries
    const tradeId = uuidv4()

    // After vault borrow/reserve succeeded, compute fees on the trade notional
    try {
        const notionalUsd = entryPriceUsd * sizeToken
        const priceSol = solPrice
        // Fee BPS: default 10 bps (0.1%) per open
        // Read fee configuration from vault params if present
        const vaultParamsSnap = await getAdminDb().ref(`/vaults/${mint}/params`).get()
        const vaultParams = vaultParamsSnap.exists() ? vaultParamsSnap.val() : {}
        const feeBps = typeof vaultParams.openFeeBps === 'number' ? vaultParams.openFeeBps : 10
        const vaultSharePct = typeof vaultParams.vaultSharePct === 'number' ? vaultParams.vaultSharePct : 0.7
        const ownerKeepPct = typeof vaultParams.ownerKeepPct === 'number' ? vaultParams.ownerKeepPct : 0.6

        const feeBreak = calculateFeesUsdToSol(notionalUsd, feeBps, priceSol, vaultSharePct, { minFeeUsd: 0.01 })

        // Load vault composition for pro-rata distribution
        const composition = await loadVaultComposition(mint)
        const distrib = distributeFeeProRataSol(feeBreak.feeSol, composition, ownerKeepPct, ownerKeepPct)

        // Deduct fee from user's stored balance (SOL) atomically
        const balanceRef = getAdminDb().ref(`/users/${uid}/balance`)
        const feeSol = feeBreak.feeSol

        // Debug: read current balance before attempting transaction to help diagnose incorrect "insufficient" failures
        try {
            const balSnap = await balanceRef.get()
            const balVal = balSnap.exists() ? balSnap.val() : null
            console.info(TAG, 'fee collection attempt', { uid, feeSol, balanceBefore: balVal })
        } catch (readErr) {
            console.warn(TAG, 'failed to read balance before fee tx', readErr)
        }

        // Collect fees using a shared CAS helper that performs read->transaction with a guarded fallback
        const snapAfter = await balanceRef.get()
        const balValAfter = snapAfter.exists() ? snapAfter.val() : null
        const balNumAfter = coerceNum(balValAfter)

        if (!Number.isFinite(balNumAfter) || balNumAfter < feeSol) {
            // insufficient funds -> let outer catch revert vault
            throw new Error('insufficient_balance_for_fee')
        }

        const txRes = await transactionWithReadGuard(balanceRef, (cur: number) => {
            if (cur < feeSol) return undefined
            return cur - feeSol
        }, { attempts: 6, backoffMs: 50, tag: 'fee_collection' })

        if (!txRes || !(txRes as any).committed) {
            throw new Error('insufficient_balance_for_fee')
        }

        // Apply distribution: increment vault/platform fee counters and ledger using transactions
        const db = getAdminDb()
        if (distrib.creatorSol > 0) {
            const creatorRef = db.ref(`/vaults/${mint}/feesForCreator`)
            await creatorRef.transaction((curr: any) => {
                const cur = coerceNum(curr)
                return cur + distrib.creatorSol
            })
        }

        for (const c of distrib.contributors) {
            const contribPath = `/vaults/${mint}/composition/contributors/${c.uid}/claimable`
            const contribRef = db.ref(contribPath)
            await contribRef.transaction((curr: any) => {
                const cur = coerceNum(curr)
                return cur + (c.sol || 0)
            })
        }

        const platformRef = db.ref(`/platform/treasury/fees`)
        await platformRef.transaction((curr: any) => {
            const cur = coerceNum(curr)
            return cur + distrib.platformSol
        })

        // ledger entry
        const feeId = uuidv4()
        await db.ref(`/fees/${feeId}`).set({
            tradeId,
            event: 'OPEN',
            uid,
            mint,
            notionalUsd,
            feeUsd: feeBreak.feeUsd,
            feeSol: feeBreak.feeSol,
            distrib,
            usedSolPrice: feeBreak.usedSolPrice,
            ts: Date.now(),
            status: 'confirmed'
        })
    } catch (feeErr) {
        // if fee processing failed after vault reserve, revert vault reservation
        try {
            await vaultRef.transaction((v: any) => {
                if (v == null) return v
                v.totalBorrowsSol = Math.max(0, (v.totalBorrowsSol || 0) - borrowSol)
                v.tvlSol = (v.tvlSol || 0) + borrowSol
                if (typeof v.tvlUsd === 'number') v.tvlUsd = Math.max(0, (v.tvlUsd || 0) + borrowUsd)
                if (typeof v.tvl === 'number') v.tvl = Math.max(0, (v.tvl || 0) + borrowUsd)
                v.updatedAt = now()
                return v
            })
        } catch (revertErr) {
            console.error('Failed to revert vault after fee error', revertErr)
        }
        throw feeErr
    }

    // write position + trade under a multi-path update. The vault's
    // `totalBorrowsSol` and TVL fields were updated in the transaction above.
    const updates: Record<string, any> = {}
    updates[`/positions/${uid}/${mint}/${posId}`] = position

    // write trade
    const totalSol = (collateralSol || 0) + (borrowSol || 0)
    updates[`/trades/${mint}/${tradeId}`] = {
        uid,
        // record combined type (e.g. 'OPEN LONG') so downstream consumers
        // can display action+direction without relying on separate fields
        type: `OPEN ${position.side}`,
        // expose posId so UI can correlate trade -> position and read leverage
        posId,
        // collateral the user supplied (in SOL)
        collateralSol,
        // amount of SOL borrowed by the vault to create leverage
        borrowedSol: borrowSol,
        // total SOL exposure = collateral + borrowed
        totalSol,
        // keep legacy `amount` for back-compat (amount previously stored collateral)
        amount: collateralSol,
        priceUsd: entryPriceUsd,
        pnlSol: null,
        ts: now(),
        // Persist the raw frontend payload if provided so the DB reflects
        // exactly what the client sent (useful for auditing / reproducing).
        rawFrontend: opts && opts.rawFrontend ? opts.rawFrontend : null,
    }

    await getAdminDb().ref().update(updates)
    return { ok: true, posId, position }
}

export async function closeLong(uid: string, mint: string, posId: string, opts: { liquidated?: boolean, markUsd?: number, solPriceUsd?: number } = {}) {
    const posPath = `/positions/${uid}/${mint}/${posId}`
    const posSnap = await getAdminDb().ref(posPath).get()
    if (!posSnap.exists()) throw new Error('position not found')
    const pos = posSnap.val()
    if (pos.status !== 'OPEN') throw new Error('not open')

    // allow caller to provide mark/solPrice overrides (useful when cache is stale or missing)
    const priceSnap = await getAdminDb().ref(`/price_cache/${mint}`).get()
    const markFromCache = priceSnap.exists() ? priceSnap.val().priceUsd : null
    const mark = (typeof opts.markUsd === 'number') ? opts.markUsd : markFromCache

    // SOL price must come from the central server price endpoint (single source of truth).
    // Do NOT fall back to the DB price_cache for SOL. If caller provided a solPriceUsd use it,
    // otherwise fetch from configured server API (`NEXT_PUBLIC_API_URL` if set).
    let solPrice: number | null = (typeof opts.solPriceUsd === 'number') ? opts.solPriceUsd : null
    if (solPrice == null) {
        try {
            const base = (process && (process.env as any).NEXT_PUBLIC_API_URL) ? (process.env as any).NEXT_PUBLIC_API_URL : ''
            const url = base ? `${base.replace(/\/$/, '')}/api/prices/sol` : `/api/prices/sol`
            const res = await fetch(url)
            if (res && res.ok) {
                const j = await res.json().catch(() => null)
                const p = (j && j.data && j.data.price) ? Number(j.data.price) : (j && j.price) ? Number(j.price) : null
                if (p != null && Number.isFinite(p) && p > 0) solPrice = p
            } else {
                console.error(TAG, 'failed to fetch SOL price from server', { status: res ? res.status : 'no-response' })
            }
        } catch (e) {
            console.error(TAG, 'error fetching SOL price from server', e)
        }
    }
    if (!mark || !solPrice) throw new Error('prices unavailable')

    // Simplified close logic per request:
    // - compute position value in SOL (notionalUsd / solPrice)
    // - return borrowed SOL to vault (decrease totalBorrowsSol, increase tvlSol)
    // - compute & distribute fee (using existing helpers)
    // - credit remaining SOL to user balance

    const pnlSol = math.computePnlSol(pos.sizeToken, pos.entryPriceUsd, mark, solPrice)
    const notionalUsd = (pos.sizeToken || 0) * mark
    const positionValueSol = solPrice > 0 ? (notionalUsd / solPrice) : 0

    const repayBorrow = pos.borrowSol || 0

    const updates: Record<string, any> = {}
    updates[`${posPath}/status`] = opts.liquidated ? 'LIQUIDATED' : 'CLOSED'
    updates[`${posPath}/closedTs`] = Date.now()
    updates[`${posPath}/lastMarkUsd`] = mark
    updates[`${posPath}/unrealizedPnlSol`] = pnlSol

    const vaultSnap2 = await getAdminDb().ref(`/vaults/${mint}`).get()
    const vault2 = vaultSnap2.exists() ? vaultSnap2.val() : null
    const prevBorrows2 = vault2 ? (vault2.totalBorrowsSol || 0) : 0
    updates[`/vaults/${mint}/totalBorrowsSol`] = Math.max(0, prevBorrows2 - repayBorrow)
    const prevTvl = vault2 ? (vault2.tvlSol || 0) : 0
    updates[`/vaults/${mint}/tvlSol`] = (prevTvl || 0) + repayBorrow
    updates[`/vaults/${mint}/updatedAt`] = Date.now()

    const tradeId = uuidv4()
    updates[`/trades/${mint}/${tradeId}`] = {
        uid,
        // include side (LONG/SHORT) in the type for clarity
        type: `${opts.liquidated ? 'LIQUIDATE' : 'CLOSE'} ${pos.side}`,
        // include posId so consumers can find matching per-user metadata
        posId,
        amount: pos.sizeToken,
        priceUsd: mark,
        pnlSol,
        ts: Date.now(),
    }
    // Also record the close trade under the user's trade tree so per-user
    // consumers (UI) can treat `/trades/{uid}` as the single source of truth.
    updates[`/trades/${uid}/${tradeId}`] = {
        uid,
        type: `${opts.liquidated ? 'LIQUIDATE' : 'CLOSE'} ${pos.side}`,
        posId,
        // include collateral/borrow/size info for easier enrichment on the client
        collateralSol: pos.collateralSol ?? null,
        borrowedSol: pos.borrowSol ?? null,
        totalSol: (pos.collateralSol || 0) + (pos.borrowSol || 0),
        supplyGot: pos.sizeToken ?? null,
        priceUsd: mark,
        pnlSol,
        ts: Date.now(),
        // provide vaultId so LiveTrades can filter by vault mint when reading per-user tree
        vaultId: mint,
        // include createdAt for the per-user shape (some clients use createdAt)
        createdAt: Date.now(),
        // also include a normalized timestamp field used by LiveTrades normalizeTrade
        timestamp: Math.floor(Date.now() / 1000),
    }
    const eventId = uuidv4()
    updates[`/events/${mint}/${eventId}`] = {
        kind: opts.liquidated ? 'LIQUIDATION' : 'CLOSE',
        posId,
        uid,
        reason: opts.liquidated ? 'MMR' : 'USER',
        ts: Date.now(),
    }

    await getAdminDb().ref().update(updates)

    try {
        const vaultParamsSnap = await getAdminDb().ref(`/vaults/${mint}/params`).get()
        const vaultParams = vaultParamsSnap.exists() ? vaultParamsSnap.val() : {}
        const feeBpsClose = typeof vaultParams.closeFeeBps === 'number' ? vaultParams.closeFeeBps : 10
        const vaultSharePctClose = typeof vaultParams.vaultSharePct === 'number' ? vaultParams.vaultSharePct : 0.7
        const ownerKeepPctClose = typeof vaultParams.ownerKeepPct === 'number' ? vaultParams.ownerKeepPct : 0.6

        const feeBreak = calculateFeesUsdToSol(notionalUsd, feeBpsClose, solPrice, vaultSharePctClose, { minFeeUsd: 0.01 })
        const composition = await loadVaultComposition(mint)
        const distrib = distributeFeeProRataSol(feeBreak.feeSol, composition, ownerKeepPctClose, ownerKeepPctClose)

        const db = getAdminDb()

        const amountAvailable = Math.max(0, positionValueSol - repayBorrow)
        const feeSol = feeBreak.feeSol || 0
        const amountToCredit = Math.max(0, amountAvailable - feeSol)

        if (distrib.creatorSol > 0) {
            await db.ref(`/vaults/${mint}/feesForCreator`).transaction((curr: any) => coerceNum(curr) + distrib.creatorSol)
        }
        for (const c of distrib.contributors) {
            await db.ref(`/vaults/${mint}/composition/contributors/${c.uid}/claimable`).transaction((curr: any) => coerceNum(curr) + (c.sol || 0))
        }
        await db.ref(`/platform/treasury/fees`).transaction((curr: any) => coerceNum(curr) + distrib.platformSol)

        const feeId = uuidv4()
        await db.ref(`/fees/${feeId}`).set({
            tradeId,
            event: 'CLOSE',
            uid,
            mint,
            notionalUsd,
            feeUsd: feeBreak.feeUsd,
            feeSol: feeBreak.feeSol,
            distrib,
            usedSolPrice: feeBreak.usedSolPrice,
            ts: Date.now(),
            status: 'confirmed'
        })

        if (amountToCredit > 0) {
            const userBalRef = db.ref(`/users/${uid}/balance`)
            const creditTx = await transactionWithReadGuard(userBalRef, (cur: number) => cur + amountToCredit, { attempts: 6, backoffMs: 50, tag: 'credit_after_close' })
            if (!creditTx || !(creditTx as any).committed) {
                throw new Error('balance_credit_failed')
            }
        }

        return { ok: true, pnlSol, feeSol: feeBreak.feeSol, creditedSol: amountToCredit }
    } catch (e) {
        console.error('Fee distribution failed during simplified close', e)
        return { ok: true, pnlSol, feeSol: 0, creditedSol: Math.max(0, positionValueSol - repayBorrow) }
    }
}

export default { createVault, creatorDeposit, openLong, closeLong }
