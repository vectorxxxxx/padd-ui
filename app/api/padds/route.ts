import { NextResponse } from 'next/server'

// Minimal placeholder for /api/padds — keepable as a 404/not-implemented
// handler so Next's type checker treats this file as a module.
export async function GET() {
    return NextResponse.json({ ok: false, reason: 'not_implemented' }, { status: 404 })
}

export async function POST() {
    return NextResponse.json({ ok: false, reason: 'not_implemented' }, { status: 404 })
}
