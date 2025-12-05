const admin = require('firebase-admin')
const path = require('path')

// Load service account JSON from repo root if present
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

admin.initializeApp({
    credential: admin.credential.cert(svc),
    databaseURL: dbUrl,
})

const db = admin.database()

async function inspect(mint, uid) {
    try {
        const priceSnap = await db.ref(`/price_cache/${mint}`).get()
        const solSnap = await db.ref(`/price_cache/WSOL_MINT`).get()
        const userSnap = uid ? await db.ref(`/users/${uid}/balance`).get() : null

        console.log('price_cache for', mint, ':', priceSnap.exists() ? priceSnap.val() : null)
        console.log('price_cache WSOL_MINT :', solSnap.exists() ? solSnap.val() : null)
        if (uid) console.log('user balance for', uid, ':', userSnap.exists() ? userSnap.val() : null)
    } catch (err) {
        console.error('error reading db', err)
    } finally {
        process.exit(0)
    }
}

const args = process.argv.slice(2)
const mint = args[0] || 'UNKNOWN_MINT'
const uid = args[1]
inspect(mint, uid)
