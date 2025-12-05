import priceSync from '../engine/priceSync'

async function main() {
    try {
        await priceSync.syncOnce()
        console.info('[SCRIPTS] price sync completed')
        process.exit(0)
    } catch (err) {
        console.error('[SCRIPTS] price sync failed', err)
        process.exit(1)
    }
}

main()
