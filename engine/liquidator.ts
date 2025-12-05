import { getAdminDb } from '../lib/firebaseAdmin'
import engine from './engine'
import * as math from './math'

const TAG = '[LIQ]'

export async function runOnce() {
    console.info(TAG, 'starting liquidator pass')
    const posSnap = await getAdminDb().ref('/positions').get()
    if (!posSnap.exists()) return
    const positions = posSnap.val()
    const nowTs = Date.now()

    for (const uid of Object.keys(positions)) {
        const byMint = positions[uid]
        for (const mint of Object.keys(byMint)) {
            const mintPositions = byMint[mint]
            const priceSnap = await getAdminDb().ref(`/price_cache/${mint}`).get()
            const solSnap = await getAdminDb().ref(`/price_cache/WSOL_MINT`).get()
            const mark = priceSnap.exists() ? priceSnap.val().priceUsd : null
            const solPrice = solSnap.exists() ? solSnap.val().priceUsd : null
            if (!mark || !solPrice) continue

            for (const posId of Object.keys(mintPositions)) {
                const pos = mintPositions[posId]
                try {
                    if (pos.status !== 'OPEN') continue
                    // Recompute current PnL & MR
                    const pnlSol = math.computePnlSol(pos.sizeToken, pos.entryPriceUsd, mark, solPrice)
                    const dt = Math.max(1, Math.floor((nowTs - (pos.entryTs || nowTs)) / 1000))
                    const interestSol = math.computeInterestSol(pos.borrowSol || 0, pos.debtAprBps || 0, dt)
                    const equitySol = math.computeEquitySol(pos.collateralSol, pnlSol, interestSol, 0)
                    const mrBps = math.computeMrBps(equitySol, pos.sizeToken, mark, solPrice)

                    const mmrBps = (await getAdminDb().ref(`/vaults/${mint}/params/mmrBps`).get()).val() || 0
                    if (mrBps < mmrBps) {
                        console.info(TAG, 'liquidating', uid, mint, posId, { mrBps, mmrBps })
                        // attempt to close via engine with liquidated=true
                        try {
                            await engine.closeLong(uid, mint, posId, { liquidated: true })
                        } catch (err) {
                            console.error(TAG, 'liquidation error', uid, mint, posId, err)
                        }
                    }
                } catch (err) {
                    console.error(TAG, 'position eval err', uid, mint, posId, err)
                }
            }
        }
    }
}

export default { runOnce }
