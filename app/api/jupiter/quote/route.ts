import { NextRequest, NextResponse } from 'next/server';

const JUP_URL = 'https://lite-api.jup.ag/ultra/v1/order';

export async function GET(req: NextRequest) {
    const { searchParams } = new URL(req.url);
    const inputMint = searchParams.get('inputMint');
    const outputMint = searchParams.get('outputMint');
    const amount = searchParams.get('amount');
    const taker = searchParams.get('taker');

    console.log('[next api]/api/jupiter/quote hit', {
        inputMint,
        outputMint,
        amount,
        taker,
    });

    if (!inputMint || !outputMint || !amount) {
        return NextResponse.json({ error: 'Missing required params' }, { status: 400 });
    }

    const url = `${JUP_URL}?${new URLSearchParams({
        inputMint,
        outputMint,
        amount,
        taker: taker || '',
    }).toString()}`;

    try {
        const res = await fetch(url, { next: { revalidate: 0 } });
        const text = await res.text();
        const body = (() => {
            try { return JSON.parse(text); } catch { return text; }
        })();
        return NextResponse.json(body, { status: res.status });
    } catch (err) {
        return NextResponse.json({ error: 'Upstream request failed' }, { status: 502 });
    }
}
