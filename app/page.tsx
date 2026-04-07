'use client'

import { useState, useEffect, useCallback, useRef } from 'react'

interface WebhookEvent {
  id: string
  source: string
  receivedAt: string
  method: string
  headers: Record<string, string>
  query: Record<string, string>
  body: unknown
  event?: string
  statusSent: number
}

interface SourceStats {
  source: string
  count: number
  lastReceivedAt: string | null
}

// ── Helpers ────────────────────────────────────────────────────────────────────

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime()
  if (diff < 60000) return `${Math.floor(diff / 1000)}s`
  if (diff < 3600000) return `${Math.floor(diff / 60000)}m`
  return `${Math.floor(diff / 3600000)}h`
}

const SOURCE_COLORS: Record<string, string> = {
  buk: '#4ade80',
  stripe: '#818cf8',
  slack: '#fb923c',
  github: '#e879f9',
  shopify: '#34d399',
  hubspot: '#f97316',
}

function sourceColor(s: string) {
  return SOURCE_COLORS[s.toLowerCase()] ?? '#94a3b8'
}

// ── JSON Tree ─────────────────────────────────────────────────────────────────

function JsonTree({ data, depth = 0 }: { data: unknown; depth?: number }) {
  const [open, setOpen] = useState(depth < 2)

  if (data === null) return <span style={{ color: '#f87171' }}>null</span>
  if (data === undefined) return <span style={{ color: '#5a5a72' }}>undefined</span>
  if (typeof data === 'boolean') return <span style={{ color: '#fbbf24' }}>{String(data)}</span>
  if (typeof data === 'number') return <span style={{ color: '#818cf8' }}>{data}</span>
  if (typeof data === 'string') return <span style={{ color: '#4ade80' }}>"{data}"</span>

  if (Array.isArray(data)) {
    if (data.length === 0) return <span style={{ color: '#5a5a72' }}>[ ]</span>
    return (
      <span>
        <CollapseBtn open={open} toggle={() => setOpen(o => !o)} label={`[ ${data.length} ]`} />
        {open && (
          <TreeChildren>
            {data.map((item, i) => (
              <div key={i}>
                <span style={{ color: '#5a5a72', fontSize: '0.75rem' }}>{i} </span>
                <JsonTree data={item} depth={depth + 1} />
              </div>
            ))}
          </TreeChildren>
        )}
      </span>
    )
  }

  if (typeof data === 'object') {
    const keys = Object.keys(data as object)
    if (keys.length === 0) return <span style={{ color: '#5a5a72' }}>{'{}'}</span>
    return (
      <span>
        <CollapseBtn open={open} toggle={() => setOpen(o => !o)} label={`{ ${keys.length} }`} />
        {open && (
          <TreeChildren>
            {keys.map(key => (
              <div key={key} style={{ display: 'flex', gap: '0.5rem', alignItems: 'flex-start' }}>
                <span style={{ color: '#a5b4fc', flexShrink: 0, whiteSpace: 'nowrap' }}>"{key}":</span>
                <JsonTree data={(data as Record<string, unknown>)[key]} depth={depth + 1} />
              </div>
            ))}
          </TreeChildren>
        )}
      </span>
    )
  }

  return <span style={{ color: '#e2e4f0' }}>{String(data)}</span>
}

function CollapseBtn({ open, toggle, label }: { open: boolean; toggle: () => void; label: string }) {
  return (
    <button onClick={toggle} style={{
      background: 'none', border: 'none', color: '#5a5a72',
      cursor: 'pointer', fontFamily: 'inherit', fontSize: 'inherit',
      padding: '0 3px', borderRadius: '3px',
    }}>
      <span style={{ fontSize: '0.6rem', marginRight: '3px' }}>{open ? '▼' : '▶'}</span>
      {label}
    </button>
  )
}

function TreeChildren({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ paddingLeft: '1.2rem', borderLeft: '1px solid #252535', marginLeft: '4px', marginTop: '2px' }}>
      {children}
    </div>
  )
}

// ── Main Dashboard ─────────────────────────────────────────────────────────────

export default function Dashboard() {
  const [events, setEvents] = useState<WebhookEvent[]>([])
  const [sources, setSources] = useState<SourceStats[]>([])
  const [activeSource, setActiveSource] = useState<string | null>(null)
  const [selected, setSelected] = useState<WebhookEvent | null>(null)
  const [tab, setTab] = useState<'body' | 'headers' | 'query'>('body')
  const [polling, setPolling] = useState(true)
  const [lastSync, setLastSync] = useState<Date | null>(null)
  const [flash, setFlash] = useState(false)
  const [copied, setCopied] = useState<string | null>(null)
  const prevCount = useRef(0)

  const origin = typeof window !== 'undefined' ? window.location.origin : ''

  const fetchEvents = useCallback(async () => {
    try {
      const url = activeSource ? `/api/events?source=${activeSource}` : '/api/events'
      const res = await fetch(url)
      const data = await res.json()
      setEvents(data.events)
      setSources(data.sources)
      setLastSync(new Date())
      if (data.events.length > prevCount.current) {
        setFlash(true)
        setTimeout(() => setFlash(false), 800)
      }
      prevCount.current = data.events.length
    } catch { /* ignore */ }
  }, [activeSource])

  useEffect(() => { fetchEvents() }, [fetchEvents])
  useEffect(() => {
    if (!polling) return
    const id = setInterval(fetchEvents, 2500)
    return () => clearInterval(id)
  }, [polling, fetchEvents])

  const clearCurrent = async () => {
    const url = activeSource ? `/api/events?source=${activeSource}` : '/api/events'
    await fetch(url, { method: 'DELETE' })
    setEvents([])
    setSelected(null)
    prevCount.current = 0
    setSources(prev => activeSource ? prev.filter(s => s.source !== activeSource) : [])
  }

  const copy = (text: string, label: string) => {
    navigator.clipboard.writeText(text)
    setCopied(label)
    setTimeout(() => setCopied(null), 2000)
  }

  const filteredEvents = activeSource
    ? events.filter(e => e.source === activeSource)
    : events

  return (
    <div style={s.root}>

      {/* ── Top Bar ── */}
      <header style={s.topbar}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <div style={s.logo}>
            <span style={{ color: 'var(--accent)', fontSize: '1.1rem' }}>◈</span>
            <span style={s.logoText}>WEBHOOK</span>
            <span style={s.logoSub}>INSPECTOR</span>
          </div>
          <div style={{ ...s.pill, borderColor: polling ? 'var(--accent)' : 'var(--border2)' }}>
            <span style={{ ...s.dot, background: polling ? 'var(--accent)' : 'var(--muted)' }} />
            {polling ? 'LIVE' : 'PAUSED'}
          </div>
          {flash && <div style={s.flashBadge}>● nuevo evento</div>}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          {lastSync && <span style={s.syncText}>sync {lastSync.toLocaleTimeString()}</span>}
          <Btn onClick={() => setPolling(p => !p)}>{polling ? '⏸' : '▶'} {polling ? 'Pausar' : 'Reanudar'}</Btn>
          <Btn onClick={clearCurrent} danger>🗑 Limpiar{activeSource ? ` (${activeSource})` : ' todo'}</Btn>
        </div>
      </header>

      {/* ── Sources Bar ── */}
      <div style={s.sourcesBar}>
        <span style={s.sourcesLabel}>FUENTES</span>
        <button
          style={{ ...s.sourceChip, ...(activeSource === null ? s.sourceChipActive : {}) }}
          onClick={() => { setActiveSource(null); setSelected(null) }}
        >
          Todas
          <span style={s.sourceCount}>{events.length}</span>
        </button>
        {sources.map(src => (
          <button
            key={src.source}
            style={{
              ...s.sourceChip,
              ...(activeSource === src.source ? s.sourceChipActive : {}),
              borderColor: activeSource === src.source ? sourceColor(src.source) : undefined,
              color: activeSource === src.source ? sourceColor(src.source) : undefined,
            }}
            onClick={() => { setActiveSource(src.source); setSelected(null) }}
          >
            <span style={{ width: '7px', height: '7px', borderRadius: '50%', background: sourceColor(src.source), flexShrink: 0 }} />
            {src.source}
            <span style={s.sourceCount}>{src.count}</span>
          </button>
        ))}
        <div style={{ flex: 1 }} />
        <span style={s.endpointHint}>
          endpoint: <span style={{ color: 'var(--accent2)' }}>{origin}/api/webhook/<span style={{ color: 'var(--accent)' }}>{'{source}'}</span></span>
          <button style={s.copySmall} onClick={() => copy(`${origin}/api/webhook/mi-fuente`, 'url')}>
            {copied === 'url' ? '✓' : '⎘'}
          </button>
        </span>
      </div>

      {/* ── Main ── */}
      <div style={s.main}>

        {/* Event List */}
        <div style={s.list}>
          {filteredEvents.length === 0 ? (
            <div style={s.empty}>
              <div style={{ fontSize: '2.5rem', marginBottom: '0.75rem', opacity: 0.2 }}>📭</div>
              <div style={{ color: 'var(--muted)', fontSize: '0.78rem', textAlign: 'center', lineHeight: 1.6 }}>
                Esperando eventos...{'\n'}
                <span style={{ color: 'var(--muted2)', fontSize: '0.72rem' }}>
                  Envía un POST a<br />
                  <span style={{ color: 'var(--accent2)' }}>/api/webhook/</span>
                  <span style={{ color: 'var(--accent)' }}>nombre</span>
                </span>
              </div>
            </div>
          ) : (
            filteredEvents.map(ev => (
              <button
                key={ev.id}
                style={{
                  ...s.eventItem,
                  ...(selected?.id === ev.id ? s.eventItemActive : {}),
                  borderLeftColor: sourceColor(ev.source),
                  animation: 'fadeIn 0.2s ease',
                }}
                onClick={() => { setSelected(ev); setTab('body') }}
              >
                <div style={s.eventTop}>
                  <span style={{ color: sourceColor(ev.source), fontSize: '0.72rem', fontWeight: 600 }}>
                    {ev.source}
                  </span>
                  <span style={s.eventTime}>{timeAgo(ev.receivedAt)}</span>
                </div>
                <div style={s.eventName}>{ev.event ?? 'webhook'}</div>
                <div style={s.eventId}>{ev.id.split('-')[0]}</div>
              </button>
            ))
          )}
        </div>

        {/* Detail Panel */}
        <div style={s.detail}>
          {selected ? (
            <>
              <div style={s.detailTop}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.35rem' }}>
                    <span style={{ ...s.sourceBadge, background: `${sourceColor(selected.source)}20`, color: sourceColor(selected.source), borderColor: `${sourceColor(selected.source)}40` }}>
                      {selected.source}
                    </span>
                    <span style={s.eventNameLg}>{selected.event ?? 'webhook'}</span>
                  </div>
                  <div style={s.detailMeta}>
                    {selected.id} · {new Date(selected.receivedAt).toLocaleString()} · HTTP {selected.statusSent}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <Btn onClick={() => copy(`${origin}/api/webhook/${selected.source}`, 'endpoint')}>
                    {copied === 'endpoint' ? '✓ copiado' : '⎘ URL'}
                  </Btn>
                  <Btn onClick={() => copy(JSON.stringify(selected.body, null, 2), 'json')}>
                    {copied === 'json' ? '✓ copiado' : '⎘ JSON'}
                  </Btn>
                </div>
              </div>

              {/* Tabs */}
              <div style={s.tabs}>
                {(['body', 'headers', 'query'] as const).map(t => (
                  <button key={t} style={{ ...s.tab, ...(tab === t ? s.tabActive : {}) }} onClick={() => setTab(t)}>
                    {t.toUpperCase()}
                    {t === 'headers' && <span style={s.tabCount}>{Object.keys(selected.headers).length}</span>}
                    {t === 'query' && Object.keys(selected.query).length > 0 && (
                      <span style={s.tabCount}>{Object.keys(selected.query).length}</span>
                    )}
                  </button>
                ))}
              </div>

              <div style={s.jsonBox}>
                {tab === 'body' && <JsonTree data={selected.body} />}
                {tab === 'headers' && <JsonTree data={selected.headers} />}
                {tab === 'query' && (
                  Object.keys(selected.query).length > 0
                    ? <JsonTree data={selected.query} />
                    : <span style={{ color: 'var(--muted)' }}>Sin query params</span>
                )}
              </div>
            </>
          ) : (
            <div style={s.noSelect}>
              <div style={{ fontSize: '3rem', opacity: 0.1, marginBottom: '1rem' }}>{'{ }'}</div>
              <div style={{ color: 'var(--muted)', fontSize: '0.82rem' }}>Selecciona un evento</div>
              <div style={{ color: 'var(--muted2)', fontSize: '0.75rem', marginTop: '0.5rem' }}>
                para inspeccionar el JSON
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

// ── Button component ──────────────────────────────────────────────────────────

function Btn({ children, onClick, danger }: { children: React.ReactNode; onClick?: () => void; danger?: boolean }) {
  return (
    <button onClick={onClick} style={{
      background: 'none',
      border: `1px solid ${danger ? '#3a1818' : 'var(--border2)'}`,
      color: danger ? '#f87171' : 'var(--muted)',
      padding: '0.3rem 0.7rem',
      borderRadius: '5px',
      cursor: 'pointer',
      fontSize: '0.72rem',
      fontFamily: 'var(--mono)',
      transition: 'all 0.15s',
      whiteSpace: 'nowrap',
    }}>
      {children}
    </button>
  )
}

// ── Styles ────────────────────────────────────────────────────────────────────

const s: Record<string, React.CSSProperties> = {
  root: { display: 'flex', flexDirection: 'column', height: '100vh', overflow: 'hidden' },
  topbar: {
    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
    padding: '0.65rem 1.25rem', borderBottom: '1px solid var(--border)',
    background: 'var(--surface)', flexShrink: 0,
  },
  logo: { display: 'flex', alignItems: 'center', gap: '0.5rem' },
  logoText: { fontFamily: 'var(--sans)', fontWeight: 700, fontSize: '0.95rem', letterSpacing: '0.12em' },
  logoSub: { fontFamily: 'var(--sans)', fontSize: '0.6rem', color: 'var(--muted)', letterSpacing: '0.18em', marginTop: '1px' },
  pill: {
    display: 'flex', alignItems: 'center', gap: '0.4rem',
    border: '1px solid', borderRadius: '4px', padding: '0.2rem 0.55rem',
    fontSize: '0.62rem', fontWeight: 700, letterSpacing: '0.1em', color: 'var(--muted)',
  },
  dot: { width: '6px', height: '6px', borderRadius: '50%', display: 'inline-block' },
  flashBadge: {
    fontSize: '0.68rem', color: 'var(--accent)', fontWeight: 600,
    animation: 'fadeIn 0.2s ease',
  },
  syncText: { fontSize: '0.68rem', color: 'var(--muted2)' },
  sourcesBar: {
    display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap',
    padding: '0.55rem 1.25rem', borderBottom: '1px solid var(--border)',
    background: 'var(--surface)', flexShrink: 0,
  },
  sourcesLabel: { fontSize: '0.6rem', color: 'var(--muted2)', fontWeight: 700, letterSpacing: '0.15em', marginRight: '0.25rem' },
  sourceChip: {
    display: 'flex', alignItems: 'center', gap: '0.4rem',
    background: 'none', border: '1px solid var(--border2)',
    color: 'var(--muted)', padding: '0.22rem 0.6rem',
    borderRadius: '20px', cursor: 'pointer', fontSize: '0.72rem',
    fontFamily: 'var(--mono)', transition: 'all 0.15s',
  },
  sourceChipActive: { background: 'var(--surface3)', color: 'var(--text)' },
  sourceCount: {
    background: 'var(--surface3)', borderRadius: '10px',
    padding: '0 0.4rem', fontSize: '0.62rem', color: 'var(--muted)',
  },
  endpointHint: { fontSize: '0.72rem', color: 'var(--muted2)', display: 'flex', alignItems: 'center', gap: '0.5rem' },
  copySmall: {
    background: 'none', border: '1px solid var(--border2)', color: 'var(--muted)',
    borderRadius: '3px', padding: '0.1rem 0.4rem', cursor: 'pointer',
    fontSize: '0.65rem', fontFamily: 'var(--mono)',
  },
  main: { display: 'flex', flex: 1, overflow: 'hidden' },
  list: {
    width: '260px', flexShrink: 0, overflowY: 'auto',
    borderRight: '1px solid var(--border)',
    background: 'var(--surface)',
  },
  empty: { display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', padding: '2rem' },
  eventItem: {
    width: '100%', background: 'none', border: 'none',
    borderLeft: '3px solid transparent',
    borderBottom: '1px solid var(--border)',
    padding: '0.7rem 0.9rem', cursor: 'pointer',
    textAlign: 'left', color: 'var(--text)', fontFamily: 'var(--mono)',
    transition: 'background 0.12s',
  },
  eventItemActive: { background: 'var(--surface3)' },
  eventTop: { display: 'flex', justifyContent: 'space-between', marginBottom: '0.2rem' },
  eventTime: { fontSize: '0.65rem', color: 'var(--muted)' },
  eventName: { fontSize: '0.78rem', color: 'var(--text)', marginBottom: '0.15rem', fontWeight: 500 },
  eventId: { fontSize: '0.62rem', color: 'var(--muted2)' },
  detail: { flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' },
  detailTop: {
    display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between',
    padding: '1rem 1.25rem', borderBottom: '1px solid var(--border)',
    background: 'var(--surface)', flexShrink: 0,
  },
  sourceBadge: {
    fontSize: '0.68rem', fontWeight: 700, padding: '0.15rem 0.55rem',
    borderRadius: '4px', border: '1px solid', letterSpacing: '0.05em',
  },
  eventNameLg: { fontFamily: 'var(--sans)', fontWeight: 700, fontSize: '1rem' },
  detailMeta: { fontSize: '0.68rem', color: 'var(--muted)' },
  tabs: {
    display: 'flex', borderBottom: '1px solid var(--border)',
    background: 'var(--surface)', flexShrink: 0,
  },
  tab: {
    display: 'flex', alignItems: 'center', gap: '0.4rem',
    padding: '0.55rem 1.1rem', background: 'none', border: 'none',
    borderBottom: '2px solid transparent', color: 'var(--muted)',
    cursor: 'pointer', fontSize: '0.68rem', fontFamily: 'var(--mono)',
    fontWeight: 700, letterSpacing: '0.1em', transition: 'all 0.15s',
  },
  tabActive: { color: 'var(--accent)', borderBottomColor: 'var(--accent)' },
  tabCount: {
    background: 'var(--surface3)', borderRadius: '10px',
    padding: '0 0.35rem', fontSize: '0.6rem', color: 'var(--muted)',
  },
  jsonBox: { flex: 1, overflow: 'auto', padding: '1.25rem 1.5rem', lineHeight: 1.75, fontSize: '0.82rem' },
  noSelect: { flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' },
}
