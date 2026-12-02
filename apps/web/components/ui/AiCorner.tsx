'use client'
import { Fragment, ReactNode, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { X, Sparkles, Send, Loader2, Database, ShieldCheck, ArrowUpRight, RotateCcw, ClipboardList } from 'lucide-react'
import { chatApi, ChatDatasetCard, ChatMessage, getApiError } from '@/lib/services'
import { useAuth } from '@/context/AuthContext'

/**
 * Floating AI mascot ("Datia") pinned to the bottom-right corner.
 * She knows which dataset page the visitor is on (read from the URL), so
 * questions need no dataset name, and she can shortlist marketplace datasets
 * for a described need. Answers stream in as they are written, the conversation
 * survives a page reload, and a need nobody covers can be handed to the request
 * board as a pre-filled draft.
 */

type Item =
  | { kind: 'user'; content: string }
  | { kind: 'assistant'; content: string; datasets: ChatDatasetCard[]; upsell: boolean }
  | { kind: 'note'; content: string }   // context switch marker, never sent to the API

const UUID = '[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}'
const DATASET_PATH = new RegExp(`^/(?:dataset|verify)/(${UUID})`)

const DATASET_SUGGESTIONS = [
  'What columns does it have?',
  'What time range and values does it cover?',
  'Show me how to load it with pandas',
  'Compare it with similar datasets',
]
const MARKET_SUGGESTIONS = [
  'I need French text data to train an NLP model',
  'Which datasets are free?',
  'Find me clean data with a commercial licence',
]

const STORAGE_KEY = 'datia_conversation'
export const REQUEST_DRAFT_KEY = 'datia_request_draft'   // read by /requests/new

function DatiaFace({ size = 34 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      {/* antenna */}
      <line x1="24" y1="6" x2="24" y2="12" stroke="#FBD98A" strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="24" cy="5" r="3" fill="#F5A623" className="datia-antenna" />
      {/* head */}
      <rect x="8" y="12" width="32" height="26" rx="10" fill="url(#datiaGrad)" />
      {/* eyes — blink via CSS */}
      <g className="datia-eyes">
        <circle cx="18" cy="24" r="3.2" fill="white" />
        <circle cx="30" cy="24" r="3.2" fill="white" />
      </g>
      {/* smile */}
      <path d="M18 31 Q24 35 30 31" stroke="white" strokeWidth="2.2" strokeLinecap="round" fill="none" />
      <defs>
        <linearGradient id="datiaGrad" x1="8" y1="12" x2="40" y2="38">
          <stop stopColor="#7F77DD" />
          <stop offset="1" stopColor="#5D52C9" />
        </linearGradient>
      </defs>
    </svg>
  )
}

/** Inline pieces of an answer: [text](/internal-path) links, **bold** and `code`. */
function renderInline(text: string, keyBase: string): ReactNode[] {
  const parts = text.split(/(\[[^\]]+\]\(\/[^)\s]*\)|\*\*[^*]+\*\*|`[^`\n]+`)/g)
  return parts.map((part, i) => {
    const key = `${keyBase}-${i}`
    const link = part.match(/^\[([^\]]+)\]\((\/[^)\s]*)\)$/)
    if (link) {
      return (
        <Link key={key} href={link[2]} className="underline underline-offset-2 font-medium" style={{ color: 'var(--accent-amber)' }}>
          {link[1]}
        </Link>
      )
    }
    const bold = part.match(/^\*\*([^*]+)\*\*$/)
    if (bold) return <strong key={key} style={{ color: 'var(--text-primary)' }}>{bold[1]}</strong>
    const code = part.match(/^`([^`\n]+)`$/)
    if (code) {
      return (
        <code key={key} className="font-mono text-[12px] px-1 py-0.5 rounded" style={{ background: 'var(--bg-card)', color: 'var(--text-primary)' }}>
          {code[1]}
        </code>
      )
    }
    return <Fragment key={key}>{part}</Fragment>
  })
}

/** Minimal renderer for Datia's answers: fenced code blocks plus the inline pieces above. */
function renderAnswer(text: string): ReactNode[] {
  // An odd number of fences means a code block is still being streamed: treat the tail as code.
  return text.split('```').map((chunk, i) => {
    if (i % 2 === 0) return <Fragment key={i}>{renderInline(chunk, String(i))}</Fragment>
    const code = chunk.replace(/^[a-zA-Z0-9_+-]*\n/, '').replace(/\n$/, '')
    return (
      <pre key={i} className="font-mono text-[11.5px] leading-relaxed my-1.5 p-2.5 rounded-lg overflow-x-auto whitespace-pre"
        style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', color: 'var(--text-primary)' }}>
        {code}
      </pre>
    )
  })
}

function DatasetRow({ d }: { d: ChatDatasetCard }) {
  const meta = [d.category, d.data_format?.toUpperCase(), d.num_rows != null ? `${d.num_rows.toLocaleString()} rows` : null]
    .filter(Boolean).join(' · ')
  return (
    <Link href={`/dataset/${d.id}`}
      className="group flex items-center gap-2.5 px-3 py-2 rounded-xl transition-colors"
      style={{ background: 'var(--bg-primary)', border: '1px solid var(--border)' }}>
      <Database size={14} className="shrink-0" style={{ color: 'var(--accent-blue)' }} />
      <div className="flex-1 min-w-0">
        <p className="text-[12.5px] font-dm font-semibold truncate" style={{ color: 'var(--text-primary)' }}>{d.title}</p>
        <p className="text-[11px] font-dm truncate" style={{ color: 'var(--text-muted)' }}>
          {meta}{d.quality_score != null ? `${meta ? ' · ' : ''}${Math.round(d.quality_score)}/100` : ''}
        </p>
      </div>
      <span className="text-[12px] font-dm font-semibold shrink-0" style={{ color: 'var(--accent-amber)' }}>
        {d.is_free ? 'Free' : `€${d.price}`}
      </span>
      <ArrowUpRight size={13} className="shrink-0 opacity-50 group-hover:opacity-100 transition-opacity" style={{ color: 'var(--text-secondary)' }} />
    </Link>
  )
}

function Bubble({ children }: { children: ReactNode }) {
  return (
    <div className="datia-msg flex items-end gap-2">
      <div className="flex-shrink-0"><DatiaFace size={22} /></div>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  )
}

const bubbleStyle = { background: 'var(--bg-primary)', border: '1px solid var(--border)', color: 'var(--text-secondary)' }

export default function AiCorner() {
  const { user, loading: authLoading } = useAuth()
  const router = useRouter()
  const pathname = usePathname()
  const datasetId = pathname?.match(DATASET_PATH)?.[1] ?? null

  const [open, setOpen] = useState(false)
  const [items, setItems] = useState<Item[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [drafting, setDrafting] = useState(false)
  const [titles, setTitles] = useState<Record<string, string>>({})   // dataset id → title, learned from answers
  const endRef = useRef<HTMLDivElement>(null)
  const lastContext = useRef<string | null>(datasetId)

  // The conversation survives a reload (same tab only; cleared on sign-out or reset).
  const restored = useRef(false)
  useEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || 'null')
      if (Array.isArray(saved?.items) && saved.items.length) {
        setItems(saved.items)
        setTitles(saved.titles || {})
        lastContext.current = saved.datasetId ?? null
      }
    } catch { /* corrupted or unavailable storage: start fresh */ }
    restored.current = true
  }, [])
  useEffect(() => {
    if (!restored.current || loading) return
    try {
      if (items.length) sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ items: items.slice(-40), titles, datasetId: lastContext.current }))
      else sessionStorage.removeItem(STORAGE_KEY)
    } catch { /* storage full or blocked: the chat still works */ }
  }, [items, titles, loading])
  useEffect(() => { if (restored.current && !authLoading && !user) setItems([]) }, [user, authLoading])

  // Moving to another page mid-conversation changes what "it" means: mark the
  // switch so earlier turns about another dataset are not replayed as context.
  useEffect(() => {
    if (!restored.current || lastContext.current === datasetId) return
    lastContext.current = datasetId
    setItems((prev) => prev.length === 0 ? prev : [
      ...prev,
      { kind: 'note', content: datasetId ? 'You opened another dataset. I am now looking at this one.' : 'You left the dataset page. Ask me about the whole marketplace.' },
    ])
  }, [datasetId])

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }) }, [items, loading, open])

  // History = the turns since the last context switch.
  const currentHistory = (list: Item[]): ChatMessage[] => {
    const lastNote = list.map((it) => it.kind).lastIndexOf('note')
    return list.slice(lastNote + 1)
      .filter((it): it is Exclude<Item, { kind: 'note' }> => it.kind !== 'note')
      .map((it) => ({ role: it.kind, content: it.content }))
  }

  const send = async (text: string) => {
    const q = text.trim()
    if (!q || loading) return
    setError(null)
    const history = currentHistory(items)
    const base: Item[] = [...items, { kind: 'user', content: q }]
    setItems(base)
    setInput('')
    setLoading(true)
    try {
      let streamed = ''
      const res = await chatApi.askStream(q, history, datasetId, (delta) => {
        streamed += delta
        setItems([...base, { kind: 'assistant', content: streamed, datasets: [], upsell: false }])
      })
      if (res.context_dataset) setTitles((t) => ({ ...t, [res.context_dataset!.id]: res.context_dataset!.title }))
      // The final payload is the cleaned answer (invented links removed) plus the dataset cards.
      setItems([...base, { kind: 'assistant', content: res.answer, datasets: res.datasets || [], upsell: res.premium_required }])
    } catch (err) {
      setError(getApiError(err))
      setItems(items)   // drop the optimistic user message and any partial answer
      setInput(q)
    } finally {
      setLoading(false)
    }
  }

  // Nothing on the marketplace fits: carry the conversation into the request survey.
  const handoff = async () => {
    if (drafting) return
    setDrafting(true); setError(null)
    try {
      const draft = await chatApi.requestDraft(currentHistory(items))
      sessionStorage.setItem(REQUEST_DRAFT_KEY, JSON.stringify(draft))
      setOpen(false)
      router.push('/requests/new?from=datia')
    } catch (err) {
      setError(getApiError(err))
    } finally {
      setDrafting(false)
    }
  }

  const reset = () => { setItems([]); setError(null) }

  const contextTitle = datasetId ? titles[datasetId] : null
  const suggestions = datasetId ? DATASET_SUGGESTIONS : MARKET_SUGGESTIONS
  const greeting = datasetId
    ? "Bonjour! I'm Datia 👋 I can see the dataset you are looking at. Ask me anything about it, no need to name it."
    : "Bonjour! I'm Datia 👋 Tell me what data you need and I will find matching datasets on the marketplace."

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col items-end gap-3">
      {open && (
        <div className="datia-panel w-[380px] max-w-[calc(100vw-2.5rem)] rounded-2xl overflow-hidden shadow-2xl flex flex-col"
          style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', maxHeight: 'min(600px, calc(100vh - 7rem))' }}>
          {/* header */}
          <div className="flex items-center gap-3 px-4 py-3 shrink-0" style={{ background: 'var(--accent-gradient)' }}>
            <DatiaFace size={30} />
            <div className="flex-1 min-w-0">
              <p className="font-syne font-bold text-sm text-white leading-tight">Datia</p>
              <p className="text-[11px] text-white/70 font-dm truncate">
                {datasetId ? (contextTitle ? `Looking at: ${contextTitle}` : 'Looking at this dataset') : 'Your data copilot'}
              </p>
            </div>
            {items.length > 0 && (
              <button onClick={reset} className="text-white/70 hover:text-white transition-colors" aria-label="New conversation" title="New conversation">
                <RotateCcw size={14} />
              </button>
            )}
            <button onClick={() => setOpen(false)} className="text-white/70 hover:text-white transition-colors" aria-label="Close chat">
              <X size={16} />
            </button>
          </div>

          {/* conversation */}
          <div className="p-4 space-y-3 overflow-y-auto flex-1 min-h-[220px]">
            <Bubble>
              <p className="px-3 py-2 rounded-2xl rounded-bl-md text-[13px] font-dm leading-relaxed" style={bubbleStyle}>{greeting}</p>
            </Bubble>

            {user && items.length === 0 && (
              <div className="pl-[30px] space-y-1.5">
                {suggestions.map((s) => (
                  <button key={s} onClick={() => send(s)}
                    className="block w-full text-left text-[12px] font-dm px-3 py-2 rounded-xl transition-colors hover:brightness-125"
                    style={{ background: 'transparent', border: '1px dashed var(--border)', color: 'var(--text-secondary)' }}>
                    {s}
                  </button>
                ))}
              </div>
            )}

            {items.map((it, i) => {
              if (it.kind === 'note') {
                return (
                  <p key={i} className="text-center text-[11px] font-dm py-1" style={{ color: 'var(--text-muted)' }}>{it.content}</p>
                )
              }
              if (it.kind === 'user') {
                return (
                  <div key={i} className="flex justify-end">
                    <p className="px-3 py-2 rounded-2xl rounded-br-md text-[13px] font-dm leading-relaxed max-w-[85%] whitespace-pre-wrap"
                      style={{ background: 'var(--accent-gradient)', color: 'white' }}>
                      {it.content}
                    </p>
                  </div>
                )
              }
              return (
                <Bubble key={i}>
                  <div className="space-y-1.5">
                    <p className="px-3 py-2 rounded-2xl rounded-bl-md text-[13px] font-dm leading-relaxed whitespace-pre-wrap break-words" style={bubbleStyle}>
                      {renderAnswer(it.content)}
                    </p>
                    {it.datasets.map((d) => <DatasetRow key={d.id} d={d} />)}
                    {it.content.includes('(/requests/new)') && !(loading && i === items.length - 1) && (
                      <button onClick={handoff} disabled={drafting}
                        className="flex items-center gap-1.5 text-[11.5px] font-dm font-semibold px-3 py-1.5 rounded-xl w-full transition-opacity disabled:opacity-60"
                        style={{ background: 'rgba(127,119,221,0.16)', color: 'var(--purple-light)' }}>
                        {drafting ? <Loader2 size={12} className="animate-spin shrink-0" /> : <ClipboardList size={12} className="shrink-0" />}
                        Post this need on the request board, pre-filled
                      </button>
                    )}
                    {it.upsell && !user?.is_premium && (
                      <Link href="/pricing" className="flex items-center gap-1.5 text-[11px] font-dm px-3 py-1.5 rounded-xl"
                        style={{ background: 'rgba(245,166,35,0.12)', color: 'var(--amber-soft)' }}>
                        <Sparkles size={11} className="shrink-0" /> Column level answers come with Premium
                      </Link>
                    )}
                  </div>
                </Bubble>
              )
            })}

            {loading && items[items.length - 1]?.kind !== 'assistant' && (
              <Bubble>
                <div className="px-3.5 py-2.5 rounded-2xl rounded-bl-md inline-flex gap-1.5" style={bubbleStyle}>
                  <span className="datia-dot" /><span className="datia-dot" /><span className="datia-dot" />
                </div>
              </Bubble>
            )}
            <div ref={endRef} />
          </div>

          {/* composer */}
          <div className="px-4 pb-3 pt-1 shrink-0">
            {error && <p className="text-[11px] font-dm mb-2" style={{ color: 'var(--danger)' }}>{error}</p>}
            {user ? (
              <>
                <form onSubmit={(e) => { e.preventDefault(); send(input) }}
                  className="flex items-center gap-2 pl-3.5 pr-1.5 py-1.5 rounded-xl"
                  style={{ background: 'var(--bg-primary)', border: '1px solid var(--border)' }}>
                  <input value={input} onChange={(e) => setInput(e.target.value)} disabled={loading} maxLength={2000}
                    placeholder={datasetId ? 'Ask about this dataset…' : 'Describe the data you need…'}
                    aria-label="Message Datia"
                    className="flex-1 min-w-0 bg-transparent outline-none text-[13px] font-dm"
                    style={{ color: 'var(--text-primary)' }} />
                  <button type="submit" disabled={loading || !input.trim()} aria-label="Send"
                    className="w-8 h-8 rounded-lg flex items-center justify-center transition-opacity disabled:opacity-40"
                    style={{ background: 'var(--accent-amber)', color: '#14132A' }}>
                    {loading ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
                  </button>
                </form>
                <p className="text-[10px] font-dm mt-2 flex items-center gap-1" style={{ color: 'var(--text-muted)' }}>
                  <ShieldCheck size={10} className="shrink-0" /> {datasetId
                    ? 'Sample and metadata only. Questions are shared anonymously with the seller.'
                    : 'Answers use the sample and metadata only, never the full dataset.'}
                </p>
              </>
            ) : (
              <Link href="/auth/login" className="btn-primary w-full justify-center text-sm mb-1">Sign in to chat with Datia</Link>
            )}
          </div>
        </div>
      )}

      {/* mascot button */}
      <button onClick={() => setOpen((v) => !v)} aria-label={open ? 'Close Datia' : 'Chat with Datia'}
        className="datia-bob group relative w-14 h-14 rounded-full flex items-center justify-center shadow-lg transition-transform duration-200 hover:scale-110"
        style={{ background: 'var(--accent-gradient)', border: '2px solid rgba(255,255,255,0.15)' }}>
        <DatiaFace />
        {!open && items.length === 0 && (
          <span className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full datia-ping" style={{ background: '#F5A623' }} />
        )}
      </button>
    </div>
  )
}
