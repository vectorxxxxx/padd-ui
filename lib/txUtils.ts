import { Reference } from 'firebase-admin/lib/database'

export async function runTransactionWithRetries(ref: Reference, updateFn: (current: any) => any, retries = 5, delayMs = 50) {
    let lastResult: any = null
    for (let attempt = 0; attempt < retries; attempt++) {
        try {
            // Use manual applyLocally = false to avoid optimistic local updates interfering
            // @ts-ignore - admin typings
            const res = await ref.transaction(updateFn, undefined, false)
            lastResult = res
            if (res && res.committed) return res
        } catch (e) {
            lastResult = { error: e }
        }
        // small backoff
        await new Promise(r => setTimeout(r, delayMs * (attempt + 1)))
    }
    return lastResult
}

export default { runTransactionWithRetries }
