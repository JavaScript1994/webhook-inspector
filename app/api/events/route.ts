import { NextRequest, NextResponse } from 'next/server'
import { getEvents, getSources, clearAll, clearSource } from '@/lib/store'

export async function GET(req: NextRequest) {
  const source = req.nextUrl.searchParams.get('source') ?? undefined
  const events = getEvents(source)
  const sources = getSources()
  return NextResponse.json({ events, sources, count: events.length })
}

export async function DELETE(req: NextRequest) {
  const source = req.nextUrl.searchParams.get('source') ?? undefined
  if (source) {
    clearSource(source)
    return NextResponse.json({ ok: true, message: `Cleared events for source: ${source}` })
  }
  clearAll()
  return NextResponse.json({ ok: true, message: 'All events cleared' })
}
