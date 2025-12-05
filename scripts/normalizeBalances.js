const admin = require('firebase-admin')
const path = require('path')
// Load local env for standalone scripts (so FB_DB_URL / GOOGLE_APPLICATION_CREDENTIALS are available)
try {
    require('dotenv').config({ path: path.join(__dirname, '..', '.env.local') })
} catch (e) {
    // ignore if dotenv not installed — we will still proceed using process.env
}

// If dotenv wasn't installed or didn't populate the env vars, try a lightweight
// parse of `.env.local` so standalone runs (node scripts/...) work without
// adding dev dependencies. This is tolerant: it only sets vars that are not
// already present in process.env.
try {
    const fs = require('fs')
    const envPath = path.join(__dirname, '..', '.env.local')
    if (fs.existsSync(envPath)) {
        const raw = fs.readFileSync(envPath, 'utf8')
        raw.split(/\r?\n/).forEach(line => {
            const trimmed = line.trim()
            if (!trimmed || trimmed.startsWith('#')) return
            const eq = trimmed.indexOf('=')
            if (eq === -1) return
            const key = trimmed.slice(0, eq).trim()
            let val = trimmed.slice(eq + 1).trim()
            // remove surrounding quotes if present
            if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
                val = val.slice(1, -1)
            }
            if (!process.env[key]) process.env[key] = val
        })
    }
} catch (e) {
    // non-fatal — we'll proceed and the script will fail with a clear message if needed
}

const svcPath = path.join(__dirname, '..', '..', 'serviceacc.json')
let svc = null
try {
    svc = require(svcPath)
} catch (e) {
    console.error('serviceacc.json not found at', svcPath)
    process.exit(1)
}

const projectId = svc.project_id
const dbUrl = process.env.FB_DB_URL || process.env.FIREBASE_DATABASE_URL || `https://${projectId}.firebaseio.com`

// Helpful debug output when run locally
console.log('normalizeBalances: using DB URL ->', dbUrl)
console.log('normalizeBalances: env FB_DB_URL ->', process.env.FB_DB_URL)
console.log('normalizeBalances: env FIREBASE_DATABASE_URL ->', process.env.FIREBASE_DATABASE_URL)
console.log('normalizeBalances: GOOGLE_APPLICATION_CREDENTIALS ->', process.env.GOOGLE_APPLICATION_CREDENTIALS)

admin.initializeApp({
    credential: admin.credential.cert(svc),
    databaseURL: dbUrl,
})

const db = admin.database()

async function normalizeAll() {
    console.log('Starting balance normalization...')
    const usersSnap = await db.ref('/users').get()
    if (!usersSnap.exists()) {
        console.log('No users found')
        return
    }

    const updates = {}
    const changes = []

    const users = usersSnap.val()
    for (const uid of Object.keys(users)) {
        try {
            const node = users[uid]
            const bal = node && Object.prototype.hasOwnProperty.call(node, 'balance') ? node.balance : undefined
            if (bal === undefined) continue

            let parsed = null
            if (typeof bal === 'number') {
                parsed = bal
            } else if (typeof bal === 'string') {
                const n = parseFloat(bal)
                if (Number.isFinite(n)) parsed = n
            } else if (typeof bal === 'object' && bal !== null) {
                // try common numeric fields
                const keys = ['balance', 'value', 'amount', 'bal']
                for (const k of keys) {
                    if (Object.prototype.hasOwnProperty.call(bal, k)) {
                        const v = bal[k]
                        const n = typeof v === 'number' ? v : (typeof v === 'string' ? parseFloat(v) : NaN)
                        if (Number.isFinite(n)) {
                            parsed = n
                            break
                        }
                    }
                }
                // last resort: try parseFloat on JSON
                if (parsed === null) {
                    try {
                        const s = JSON.stringify(bal)
                        const n = parseFloat(s)
                        if (Number.isFinite(n)) parsed = n
                    } catch (e) { }
                }
            }

            if (parsed === null) {
                console.log(`Skipping user ${uid}: balance value not parseable:`, bal)
                continue
            }

            // If parsed differs from stored primitive number, update
            if (typeof bal !== 'number' || Number(bal) !== parsed) {
                updates[`/users/${uid}/balance`] = parsed
                changes.push({ uid, from: bal, to: parsed })
            }
        } catch (err) {
            console.error('Error processing user', uid, err)
        }
    }

    console.log(`Planned changes: ${changes.length}`)
    if (changes.length > 0) console.table(changes.slice(0, 50))

    if (Object.keys(updates).length === 0) {
        console.log('No updates necessary')
        process.exit(0)
    }

    // Apply updates atomically via update()
    try {
        await db.ref().update(updates)
        console.log('Applied updates successfully')
    } catch (e) {
        console.error('Failed to apply updates', e)
    }

    process.exit(0)
}

normalizeAll().catch(err => {
    console.error('Normalization failed', err)
    process.exit(1)
})
