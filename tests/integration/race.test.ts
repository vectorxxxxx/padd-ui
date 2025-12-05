import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { transactionWithReadGuard } from '../../lib/balanceTx'
import { getAdminDb } from '../../lib/firebaseAdmin'

// This integration test requires the RTDB emulator. Set FIREBASE_DATABASE_EMULATOR_HOST before running.

describe('RTDB race: reserve then fee', () => {
    let db: any
    const uid = 'test_race_user'
    const path = `/users/${uid}/balance`

    beforeAll(() => {
        if (!process.env.FIREBASE_DATABASE_EMULATOR_HOST && !process.env.FB_DB_URL) {
            // If no emulator configured, skip tests by throwing; vitest will show as failed.
            console.warn('RTDB emulator not configured; set FIREBASE_DATABASE_EMULATOR_HOST to run integration tests.')
        }
        db = getAdminDb()
    })

    afterAll(async () => {
        try {
            await db.ref(`/users/${uid}`).remove()
        } catch (e) {
            // ignore
        }
    })

    it('applies reserve and fee concurrently without failing', async () => {
        // initial balance
        const initial = 17.9915
        await db.ref(path).set(initial)

        const fee = 0.0055
        const deduct = 1

        const ref = db.ref(path)

        const [reserveTx, feeTx] = await Promise.all([
            transactionWithReadGuard(ref, (cur) => {
                if (cur < deduct) return undefined
                return cur - deduct
            }, { attempts: 6, backoffMs: 20, tag: 'test_reserve' }),
            transactionWithReadGuard(ref, (cur) => {
                if (cur < fee) return undefined
                return cur - fee
            }, { attempts: 6, backoffMs: 20, tag: 'test_fee' }),
        ])

        expect(reserveTx).toBeTruthy()
        expect((reserveTx as any).committed).toBeTruthy()
        expect(feeTx).toBeTruthy()
        expect((feeTx as any).committed).toBeTruthy()

        const finalSnap = await ref.get()
        const final = finalSnap.exists() ? finalSnap.val() : null
        const expected = initial - deduct - fee
        // allow tiny floating error
        expect(Math.abs(final - expected)).toBeLessThan(1e-9)
    })
})
