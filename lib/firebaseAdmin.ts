import admin from 'firebase-admin'

if (!admin.apps.length) {
    // Database URL preference
    const dbUrl = process.env.FB_DB_URL ?? process.env.FIREBASE_DATABASE_URL

    // 1) Try a full service account JSON provided as an env var (raw JSON or base64).
    const svcJsonRaw = process.env.FIREBASE_SERVICE_ACCOUNT || process.env.FB_SA_JSON || process.env.SERVICE_ACCOUNT_JSON
    const svcJsonB64 = process.env.FIREBASE_SERVICE_ACCOUNT_B64 || process.env.SERVICE_ACCOUNT_BASE64 || process.env.FB_SA_B64
    if (svcJsonRaw || svcJsonB64) {
        try {
            let parsed: any = null
            if (svcJsonRaw) {
                parsed = JSON.parse(svcJsonRaw)
            } else {
                const decoded = Buffer.from(svcJsonB64 as string, 'base64').toString('utf8')
                parsed = JSON.parse(decoded)
            }
            admin.initializeApp({
                credential: admin.credential.cert(parsed as any),
                databaseURL: dbUrl,
            })
            console.info('[ENGINE] Firebase admin initialized from FIREBASE_SERVICE_ACCOUNT (env)')
        } catch (err) {
            console.error('[ENGINE] Failed to parse FIREBASE_SERVICE_ACCOUNT (env), falling back', err)
            // fall through to next methods
        }
    }

    // 2) If not initialized yet and explicit private key pieces are provided
    if (!admin.apps.length) {
        const projectId = process.env.FB_PROJECT_ID
        const clientEmail = process.env.FB_CLIENT_EMAIL
        const privateKey = process.env.FB_PRIVATE_KEY
        if (projectId && clientEmail && privateKey) {
            try {
                admin.initializeApp({
                    credential: admin.credential.cert({
                        projectId,
                        clientEmail,
                        privateKey: privateKey.replace(/\\n/g, '\n'),
                    }),
                    databaseURL: dbUrl,
                })
                console.info('[ENGINE] Firebase admin initialized from FB_PRIVATE_KEY')
            } catch (err) {
                console.error('[ENGINE] Firebase admin init error (private key)', err)
                throw err
            }
        }
    }

    // 3) Fallback to application default credentials (GOOGLE_APPLICATION_CREDENTIALS)
    if (!admin.apps.length) {
        try {
            admin.initializeApp({
                credential: admin.credential.applicationDefault(),
                databaseURL: dbUrl,
            })
            console.info('[ENGINE] Firebase admin initialized with applicationDefault credentials')
        } catch (err) {
            console.error('[ENGINE] Firebase admin final init error', err)
            throw err
        }
    }
}

export async function verifyIdToken(idToken: string) {
    if (!admin.apps || !admin.apps.length) {
        const msg = 'Firebase Admin SDK not initialized (no apps). Ensure credentials (FIREBASE_SERVICE_ACCOUNT / FB_PRIVATE_KEY or GOOGLE_APPLICATION_CREDENTIALS) and FB_DB_URL are set.'
        console.error('[ENGINE] verifyIdToken precheck failed:', msg)
        throw new Error(msg)
    }
    try {
        return await admin.auth().verifyIdToken(idToken)
    } catch (err: any) {
        console.error('[ENGINE] verifyIdToken error', err && err.message ? err.message : err)
        // add hint for common causes
        if ((err && err.code) || (err && /credential/i.test(String(err.message || '')))) {
            throw new Error('Failed to verify ID token: ' + (err && err.message ? err.message : String(err)) + '. Check service account credentials and project configuration on the server.')
        }
        throw err
    }
}

export function getAdminDb() {
    if (!admin.apps || !admin.apps.length) {
        const msg = 'Firebase Admin SDK not initialized (no apps). Ensure service account / FB_DB_URL or GOOGLE_APPLICATION_CREDENTIALS are set.'
        console.error('[ENGINE] getAdminDb precheck failed:', msg)
        throw new Error(msg)
    }
    try {
        return admin.database()
    } catch (err: any) {
        console.error('[ENGINE] admin.database() access error', err && err.message ? err.message : err)
        throw new Error('Firebase Admin Database not initialized. Ensure service account / FB_DB_URL are set and restart the server. ' + (err && err.message ? err.message : String(err)))
    }
}

export default admin
