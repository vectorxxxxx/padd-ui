#!/usr/bin/env tsx
import fs from 'fs'
import path from 'path'

// Minimal dotenv loader for .env.local so running this script picks up same env as Next dev
function loadDotEnvLocal() {
    try {
        const envPath = path.resolve(process.cwd(), '.env.local')
        if (!fs.existsSync(envPath)) return
        const raw = fs.readFileSync(envPath, 'utf8')
        for (const line of raw.split(/\r?\n/)) {
            const t = line.trim()
            if (!t || t.startsWith('#')) continue
            const eq = t.indexOf('=')
            if (eq === -1) continue
            const key = t.slice(0, eq).trim()
            let val = t.slice(eq + 1).trim()
            // Remove surrounding quotes
            if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
                val = val.slice(1, -1)
            }
            // Unescape literal \n sequences
            val = val.replace(/\\n/g, '\n')
            if (process.env[key] === undefined) process.env[key] = val
        }
    } catch (err) {
        console.warn('[TEST] failed to load .env.local', err)
    }
}

async function main() {
    loadDotEnvLocal()
    // Import the firebaseAdmin module after loading env so initialization can see FB_DB_URL
    const adminMod = await import('../lib/firebaseAdmin')
    const admin = (adminMod && (adminMod as any).default) || adminMod
    const getAdminDb = (adminMod as any).getAdminDb
    const verifyIdToken = (adminMod as any).verifyIdToken

    console.log('[TEST] Environment:')
    console.log('  FB_DB_URL=', process.env.FB_DB_URL)
    console.log('  FIREBASE_SERVICE_ACCOUNT=', !!process.env.FIREBASE_SERVICE_ACCOUNT)
    console.log('  FB_PROJECT_ID=', process.env.FB_PROJECT_ID)
    console.log('  FB_CLIENT_EMAIL=', process.env.FB_CLIENT_EMAIL)
    console.log('  FB_PRIVATE_KEY=', !!process.env.FB_PRIVATE_KEY)
    console.log('[TEST] admin.apps.length =', admin?.apps ? admin.apps.length : 'no-admin')

    try {
        const db = getAdminDb()
        console.log('[TEST] getAdminDb() succeeded')
        const ref = db.ref('/admin_test')
        const snap = await ref.get()
        console.log('[TEST] read /admin_test exists=', snap.exists())
        await ref.set({ lastChecked: Date.now() })
        console.log('[TEST] wrote /admin_test ok')
    } catch (err: any) {
        console.error('[TEST] DB access error:', err && err.message ? err.message : err)
    }

    // Optional: verify an ID token if you set TEST_ID_TOKEN env var
    const testToken = process.env.TEST_ID_TOKEN
    if (testToken) {
        try {
            const decoded = await verifyIdToken(testToken)
            console.log('[TEST] verifyIdToken success:', decoded)
        } catch (err: any) {
            console.error('[TEST] verifyIdToken error:', err && err.message ? err.message : err)
        }
    } else {
        console.log('[TEST] No TEST_ID_TOKEN provided; skipping token verification')
    }
}

main().catch((e) => {
    console.error('[TEST] unexpected error', e)
    process.exit(1)
})
