import { randomUUID } from 'crypto'

export interface WebhookEvent {
  id: string
  source: string          // e.g. "buk", "validador", "stripe", "slack"
  receivedAt: string
  method: string
  headers: Record<string, string>
  query: Record<string, string>
  body: unknown
  event?: string          // extracted from known event headers
  statusSent: number      // HTTP status we responded with
}

export interface SourceStats {
  source: string
  count: number
  lastReceivedAt: string | null
}

// ── Global store ──────────────────────────────────────────────────────────────
declare global {
  // eslint-disable-next-line no-var
  var __webhookStore: WebhookEvent[] | undefined
}

if (!global.__webhookStore) global.__webhookStore = []

const MAX_EVENTS = 200

// ── Writers ───────────────────────────────────────────────────────────────────
export function createEvent(
  source: string,
  method: string,
  headers: Record<string, string>,
  query: Record<string, string>,
  body: unknown,
  statusSent = 200,
): WebhookEvent {
  const event: WebhookEvent = {
    id: randomUUID(),
    source,
    receivedAt: new Date().toISOString(),
    method,
    headers,
    query,
    body,
    event: extractEventName(headers),
    statusSent,
  }
  global.__webhookStore!.unshift(event)
  if (global.__webhookStore!.length > MAX_EVENTS) {
    global.__webhookStore!.pop()
  }
  return event
}

export function clearSource(source: string): void {
  global.__webhookStore = global.__webhookStore!.filter(e => e.source !== source)
}

export function clearAll(): void {
  global.__webhookStore = []
}

// ── Readers ───────────────────────────────────────────────────────────────────
export function getEvents(source?: string): WebhookEvent[] {
  const all = global.__webhookStore ?? []
  return source ? all.filter(e => e.source === source) : all
}

export function getSources(): SourceStats[] {
  const map = new Map<string, SourceStats>()
  for (const ev of global.__webhookStore ?? []) {
    if (!map.has(ev.source)) {
      map.set(ev.source, { source: ev.source, count: 0, lastReceivedAt: null })
    }
    const s = map.get(ev.source)!
    s.count++
    if (!s.lastReceivedAt || ev.receivedAt > s.lastReceivedAt) {
      s.lastReceivedAt = ev.receivedAt
    }
  }
  return Array.from(map.values()).sort((a, b) =>
    (b.lastReceivedAt ?? '').localeCompare(a.lastReceivedAt ?? ''),
  )
}

// ── Helpers ───────────────────────────────────────────────────────────────────

/** Tries to extract a human-readable event name from common webhook headers */
function extractEventName(headers: Record<string, string>): string | undefined {
  const candidates = [
    'x-buk-event',
    'x-webhook-event',
    'x-github-event',
    'x-gitlab-event',
    'stripe-signature', // Stripe doesn't send event in header, but we keep it
    'x-event-type',
    'x-event-key',
    'x-hook-event',
    'x-shopify-topic',
    'x-hubspot-topic',
    'x-slack-retry-reason',
  ]
  for (const h of candidates) {
    if (headers[h]) return headers[h]
  }
  return undefined
}

/** Captures only useful headers, skipping noise */
export function filterHeaders(raw: Headers): Record<string, string> {
  const result: Record<string, string> = {}
  raw.forEach((value, key) => {
    // skip internal vercel/cloudflare noise headers
    if (key.startsWith('x-vercel-') || key.startsWith('cf-') || key === 'x-forwarded-proto') return
    result[key] = value
  })
  return result
}
