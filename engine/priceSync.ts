import { getAdminDb } from '../lib/firebaseAdmin'

const DEXSCREENER_BASE = process.env.DEXSCREENER_BASE || 'https://api.dexscreener.com'
const JUP_PRICE_URL = process.env.JUP_PRICE_URL || 'https://price.jup.ag/v6/price'

// Small in-file list of token mints to sync. TODO: move to DB/config.
const TOKENS = [
    { mint: 'WSOL_MINT', label: 'SOL', source: 'coingecko', coingeckoId: 'solana' },
    // Add other tokens by mint below. Replace with real mint addresses as needed.
]

async function fetchFromDexscreener(mint: string) {
    try {
        const url = `${DEXSCREENER_BASE}/latest/dex/tokens/${mint}`
        const res = await fetch(url)
        if (!res.ok) throw new Error(`dexscreener ${res.status}`)
        const j = await res.json()
        // Best-effort parse
        const priceUsd = Number(j.pairs?.[0]?.priceUsd ?? null)
        return { priceUsd: isNaN(priceUsd) ? null : priceUsd, src: 'dexscreener' }
    } catch (err) {
        console.warn('[PRICE] dexscreener fetch failed for', mint, err)
        return { priceUsd: null, src: 'dexscreener' }
    }
}

async function fetchFromJupiter(mint: string) {
    try {
        const url = `${JUP_PRICE_URL}?mint=${mint}`
        const res = await fetch(url)
        if (!res.ok) throw new Error(`jup ${res.status}`)
        const j = await res.json()
        const priceUsd = Number(j?.data?.price ?? null)
        return { priceUsd: isNaN(priceUsd) ? null : priceUsd, src: 'jupiter' }
    } catch (err) {
        console.warn('[PRICE] jupiter fetch failed for', mint, err)
        return { priceUsd: null, src: 'jupiter' }
    }
}

export async function syncOnce() {
    for (const t of TOKENS) {
        try {
            // Try Jupiter first, then Dexscreener
            const j = await fetchFromJupiter(t.mint)
            const d = await fetchFromDexscreener(t.mint)
            const priceUsd = j.priceUsd ?? d.priceUsd ?? null
            const payload = {
                priceUsd,
                mcUsd: null,
                ts: Date.now(),
                src: j.priceUsd ? j.src : d.src,
            }
            await getAdminDb().ref(`/price_cache/${t.mint}`).set(payload)
            console.info('[PRICE] updated', t.mint, payload)
        } catch (err) {
            console.error('[PRICE] sync error for', t.mint, err)
        }
    }
}

export default { syncOnce }
