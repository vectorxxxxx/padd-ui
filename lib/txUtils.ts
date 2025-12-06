// Avoid importing internal firebase-admin types which may be unavailable in this
// environment; accept `ref` as `any` instead.
export async function runTransactionWithRetries(ref: any, updateFn: (current: any) => any, retries = 5, delayMs = 50) {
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
