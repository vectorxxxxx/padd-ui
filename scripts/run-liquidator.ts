import liquidator from '../engine/liquidator'

async function main() {
    try {
        await liquidator.runOnce()
        console.info('[SCRIPTS] liquidator pass completed')
        process.exit(0)
    } catch (err) {
        console.error('[SCRIPTS] liquidator failed', err)
        process.exit(1)
    }
}

main()
