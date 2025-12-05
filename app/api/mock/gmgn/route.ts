import fs from 'fs/promises';
import path from 'path';

export async function GET() {
    // gate the mock route behind an explicit env var so it won't accidentally
    // be used during normal development or CI. Set NEXT_PUBLIC_USE_MOCK_GMGN='true'
    // to enable it.
    const enabled = process.env.NEXT_PUBLIC_USE_MOCK_GMGN === 'true';
    if (!enabled) {
        return new Response(JSON.stringify({ error: 'mock gmgn disabled' }), {
            status: 404,
            headers: { 'Content-Type': 'application/json' },
        });
    }

    try {
        const samplePath = path.resolve(process.cwd(), '../server/gmgn_sample.json');
        const data = await fs.readFile(samplePath, 'utf-8');
        return new Response(data, {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
        });
    } catch (err) {
        return new Response(JSON.stringify({ error: String(err) }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' },
        });
    }
}
