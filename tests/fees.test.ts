import { describe, expect, it } from 'vitest'
import { calculateFeesUsdToSol, distributeFeeProRataSol } from '../engine/fees'

describe('padd-ui engine fees', () => {
    it('calculates usd->sol fee and split', () => {
        const notionalUsd = 100
        const feeBps = 10
        const solPrice = 40
        const res = calculateFeesUsdToSol(notionalUsd, feeBps, solPrice, 0.7, { minFeeUsd: 0.01 })
        expect(res.feeUsd).toBeCloseTo(0.1)
        expect(res.feeSol).toBeCloseTo(0.1 / 40)
        expect(res.feeVaultSol).toBeCloseTo((0.1 / 40) * 0.7)
    })

    it('distributes fee pro-rata according to composition', () => {
        const totalFeeSol = 1
        const composition = { creator: { uid: 'c', sol: 60 }, contributors: [{ uid: 'a', sol: 40 }] }
        const distrib = distributeFeeProRataSol(totalFeeSol, composition, 0.6, 0.6)
        // creator share of capital = 60/(60+40)=0.6 -> ownerPortion = 0.6 SOL -> keep = 0.36
        expect(distrib.creatorSol).toBeCloseTo(0.36)
        // contributor ownerPortion = 0.4 SOL -> keep = 0.24
        expect(distrib.contributors.find(c => c.uid === 'a')!.sol).toBeCloseTo(0.24)
        // platform = remainder (should be about 0.4)
        expect(distrib.platformSol).toBeCloseTo(0.4)
        expect(distrib.allocatedSum).toBeCloseTo(1)
    })
})
