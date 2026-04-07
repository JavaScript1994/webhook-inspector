import { NextRequest, NextResponse } from 'next/server'
import { createEvent, filterHeaders } from '@/lib/store'

interface RouteParams {
  params: { source: string }
}

export async function POST(req: NextRequest, { params }: RouteParams) {
  try {
    const source = params.source.toLowerCase().trim()

    // Parse body — accept JSON, form-urlencoded, or raw text
    const contentType = req.headers.get('content-type') ?? ''
    let body: unknown = null

    if (contentType.includes('application/json')) {
      body = await req.json().catch(() => null)
    } else if (contentType.includes('application/x-www-form-urlencoded')) {
      const text = await req.text()
      body = Object.fromEntries(new URLSearchParams(text))
    } else {
      body = await req.text()
    }

    // Capture query params
    const query: Record<string, string> = {}
    req.nextUrl.searchParams.forEach((value, key) => { query[key] = value })

    const headers = filterHeaders(req.headers)

    const event = createEvent(source, req.method, headers, query, body, 200)

    console.log(`[webhook-inspector] ${source} → ${event.event ?? 'event'} | ${event.id}`)

    return NextResponse.json({ ok: true, id: event.id }, { status: 200 })
  } catch (err) {
    console.error('[webhook-inspector] Error:', err)
    return NextResponse.json({ ok: false, error: 'Internal error' }, { status: 500 })
  }
}

// GET — quick health check for each source endpoint
export async function GET(_req: NextRequest, { params }: RouteParams) {
  return NextResponse.json({
    endpoint: `POST /api/webhook/${params.source}`,
    status: 'ready',
    tip: 'Send a POST request with your JSON payload.',
  })
}
