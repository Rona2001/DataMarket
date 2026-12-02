'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ChevronRight, ChevronLeft, Check, Loader2, AlertCircle, Send, ClipboardList } from 'lucide-react'
import Navbar from '@/components/layout/Navbar'
import { requestApi, getApiError, RequestInput, DatasetRequest } from '@/lib/services'
import { useAuth } from '@/context/AuthContext'
import {
  CATEGORIES, DATA_TYPES, VOLUMES, INTENDED_USES, RGPD_CONSTRAINTS, BUDGET_RANGES,
  dataTypeLabel, volumeLabel, useLabel, rgpdLabel, budgetLabel,
} from '@/lib/requestTaxonomy'

type Answers = {
  domain: string
  data_types: string[]
  volume: string
  intended_use: string
  rgpd_constraint: string
  budget_range: string
  deadline: string
  free_text: string
}

const EMPTY: Answers = {
  domain: '', data_types: [], volume: '', intended_use: '',
  rgpd_constraint: '', budget_range: '', deadline: '', free_text: '',
}

const TOTAL_STEPS = 8   // 0..7 questions, then review at index 8

function Pill({ selected, label, onClick }: { selected: boolean; label: string; onClick: () => void }) {
  return (
    <button onClick={onClick}
      className="text-left px-4 py-3 rounded-xl text-sm font-dm transition-all"
      style={{
        background: selected ? 'rgba(79,110,247,0.12)' : 'var(--bg-card)',
        border: `1px solid ${selected ? 'var(--accent-blue)' : 'var(--border)'}`,
        color: selected ? 'var(--text-primary)' : 'var(--text-secondary)',
      }}>
      <span className="flex items-center gap-2">
        {selected && <Check size={14} style={{ color: 'var(--accent-blue)' }} />}
        {label}
      </span>
    </button>
  )
}

export default function NewRequestPage() {
  const router = useRouter()
  const { user, loading: authLoading } = useAuth()
  const [step, setStep] = useState(0)
  const [a, setA] = useState<Answers>(EMPTY)
  const [otherDomain, setOtherDomain] = useState('')
  const [draft, setDraft] = useState<DatasetRequest | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)

  const [fromDatia, setFromDatia] = useState(false)

  // Arriving from Datia: start from the draft she built out of the conversation.
  // Only values the survey knows are kept; everything stays editable.
  useEffect(() => {
    let draft: any
    try {
      draft = JSON.parse(sessionStorage.getItem('datia_request_draft') || 'null')
      sessionStorage.removeItem('datia_request_draft')
    } catch { return }
    if (!draft) return
    const known = (list: { value: string }[], v: unknown) => (typeof v === 'string' && list.some((o) => o.value === v) ? v : '')
    const domain = typeof draft.domain === 'string' ? draft.domain.trim() : ''
    const category = CATEGORIES.find((c) => c.toLowerCase() === domain.toLowerCase())
    setA({
      ...EMPTY,
      domain: category ?? (domain ? 'Other' : ''),
      data_types: Array.isArray(draft.data_types) ? draft.data_types.filter((t: unknown) => DATA_TYPES.some((o) => o.value === t)) : [],
      volume: known(VOLUMES, draft.volume),
      intended_use: known(INTENDED_USES, draft.intended_use),
      rgpd_constraint: known(RGPD_CONSTRAINTS, draft.rgpd_constraint),
      budget_range: known(BUDGET_RANGES, draft.budget_range),
      free_text: typeof draft.free_text === 'string' ? draft.free_text : '',
    })
    if (!category && domain) setOtherDomain(domain)
    setFromDatia(true)
  }, [])

  const domainValue = a.domain === 'Other' ? otherDomain.trim() : a.domain

  const canContinue = (): boolean => {
    switch (step) {
      case 0: return !!domainValue
      case 1: return a.data_types.length > 0
      case 2: return !!a.volume
      case 3: return !!a.intended_use
      case 4: return !!a.rgpd_constraint
      case 5: return !!a.budget_range
      default: return true   // deadline (6) + free text (7) optional
    }
  }

  const toInput = (): RequestInput => ({
    domain: domainValue,
    data_types: a.data_types,
    volume: a.volume,
    intended_use: a.intended_use,
    rgpd_constraint: a.rgpd_constraint,
    budget_range: a.budget_range,
    deadline: a.deadline || undefined,
    free_text: a.free_text || undefined,
  })

  const goToReview = async () => {
    setBusy(true); setError(null)
    try {
      const saved = draft
        ? await requestApi.update(draft.id, toInput())
        : await requestApi.create(toInput())
      setDraft(saved)
      setStep(TOTAL_STEPS)
    } catch (err) {
      setError(getApiError(err))
    } finally {
      setBusy(false)
    }
  }

  const handleSubmit = async () => {
    if (!draft) return
    setBusy(true); setError(null)
    try {
      await requestApi.submit(draft.id)
      setDone(true)
    } catch (err) {
      setError(getApiError(err))
    } finally {
      setBusy(false)
    }
  }

  const toggleType = (v: string) =>
    setA({ ...a, data_types: a.data_types.includes(v) ? a.data_types.filter((x) => x !== v) : [...a.data_types, v] })

  // ── Gate: must be signed in ────────────────────────────────────────────────
  if (!authLoading && !user) {
    return (
      <div className="min-h-screen" style={{ background: 'var(--bg-primary)' }}>
        <Navbar />
        <main className="max-w-lg mx-auto px-6 pt-40 text-center">
          <ClipboardList size={28} className="mx-auto mb-3" style={{ color: 'var(--accent-blue)' }} />
          <h1 className="font-syne font-bold text-2xl text-white mb-2">Post a data request</h1>
          <p className="text-sm mb-6" style={{ color: 'var(--text-secondary)' }}>
            Sign in to describe the dataset you need — sellers will respond through the platform.
          </p>
          <button onClick={() => router.push('/auth/login')} className="btn-primary justify-center inline-flex px-6 py-3">Sign in</button>
        </main>
      </div>
    )
  }

  if (done) {
    return (
      <div className="min-h-screen" style={{ background: 'var(--bg-primary)' }}>
        <Navbar />
        <main className="max-w-lg mx-auto px-6 pt-40 text-center">
          <div className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-5"
            style={{ background: 'rgba(16,185,129,0.15)', border: '2px solid #10B981' }}>
            <Check size={30} style={{ color: '#10B981' }} />
          </div>
          <h1 className="font-syne font-bold text-2xl text-white mb-2">Request submitted</h1>
          <p className="text-sm mb-6" style={{ color: 'var(--text-secondary)' }}>
            We'll review it and publish it to the board shortly. You'll be emailed when a seller responds.
          </p>
          <div className="flex flex-col gap-3">
            <button onClick={() => router.push('/requests')} className="btn-primary justify-center py-3">Browse the request board</button>
          </div>
        </main>
      </div>
    )
  }

  const QUESTIONS = [
    {
      title: 'What domain is the data in?',
      body: (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2.5">
            {CATEGORIES.map((c) => <Pill key={c} label={c} selected={a.domain === c} onClick={() => setA({ ...a, domain: c })} />)}
          </div>
          {a.domain === 'Other' && (
            <input className="input" placeholder="Describe the domain…" value={otherDomain} onChange={(e) => setOtherDomain(e.target.value)} />
          )}
        </div>
      ),
    },
    {
      title: 'What type of data do you need?',
      hint: 'Select all that apply.',
      body: <div className="grid grid-cols-2 gap-2.5">{DATA_TYPES.map((o) => <Pill key={o.value} label={o.label} selected={a.data_types.includes(o.value)} onClick={() => toggleType(o.value)} />)}</div>,
    },
    { title: 'Roughly how much data?', body: <div className="grid gap-2.5">{VOLUMES.map((o) => <Pill key={o.value} label={o.label} selected={a.volume === o.value} onClick={() => setA({ ...a, volume: o.value })} />)}</div> },
    { title: 'What will you use it for?', body: <div className="grid gap-2.5">{INTENDED_USES.map((o) => <Pill key={o.value} label={o.label} selected={a.intended_use === o.value} onClick={() => setA({ ...a, intended_use: o.value })} />)}</div> },
    { title: 'Any RGPD constraint?', body: <div className="grid gap-2.5">{RGPD_CONSTRAINTS.map((o) => <Pill key={o.value} label={o.label} selected={a.rgpd_constraint === o.value} onClick={() => setA({ ...a, rgpd_constraint: o.value })} />)}</div> },
    { title: 'What is your budget?', body: <div className="grid grid-cols-2 gap-2.5">{BUDGET_RANGES.map((o) => <Pill key={o.value} label={o.label} selected={a.budget_range === o.value} onClick={() => setA({ ...a, budget_range: o.value })} />)}</div> },
    { title: 'When do you need it? (optional)', body: <input className="input" placeholder="e.g. within 2 weeks, by Q1 2026…" value={a.deadline} onChange={(e) => setA({ ...a, deadline: e.target.value })} /> },
    { title: 'Anything specific we didn’t ask about? (optional)', hint: 'The most useful signal is often what the dropdowns missed.', body: <textarea className="input resize-none" rows={4} placeholder="Describe any specific requirement…" value={a.free_text} onChange={(e) => setA({ ...a, free_text: e.target.value })} /> },
  ]

  const isReview = step === TOTAL_STEPS

  return (
    <div className="min-h-screen" style={{ background: 'var(--bg-primary)' }}>
      <Navbar />
      <main className="max-w-xl mx-auto px-6 pt-28 pb-20">
        {/* Progress */}
        <div className="flex items-center gap-1.5 mb-8">
          {Array.from({ length: TOTAL_STEPS + 1 }).map((_, i) => (
            <div key={i} className="h-1 flex-1 rounded-full transition-all"
              style={{ background: i <= step ? 'var(--accent-blue)' : 'var(--border)' }} />
          ))}
        </div>

        {error && (
          <div className="flex items-center gap-2 p-3 rounded-xl text-sm font-dm mb-5"
            style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.2)', color: '#FCA5A5' }}>
            <AlertCircle size={15} className="flex-shrink-0" /> {error}
          </div>
        )}

        {!isReview ? (
          <div>
            {fromDatia && (
              <p className="text-xs font-dm mb-3 px-3 py-2 rounded-lg" style={{ background: 'rgba(127,119,221,0.14)', color: 'var(--purple-light)' }}>
                Datia pre-filled this from your conversation. Check each answer and complete what is missing.
              </p>
            )}
            <p className="text-xs font-dm mb-1" style={{ color: 'var(--text-muted)' }}>Question {step + 1} of {TOTAL_STEPS}</p>
            <h1 className="font-syne font-bold text-2xl text-white mb-1">{QUESTIONS[step].title}</h1>
            {QUESTIONS[step].hint && <p className="text-sm mb-5" style={{ color: 'var(--text-secondary)' }}>{QUESTIONS[step].hint}</p>}
            <div className="mt-5">{QUESTIONS[step].body}</div>

            <div className="flex gap-3 mt-8">
              {step > 0 && <button onClick={() => setStep(step - 1)} className="btn-ghost flex-1 justify-center"><ChevronLeft size={16} /> Back</button>}
              {step < TOTAL_STEPS - 1 ? (
                <button disabled={!canContinue()} onClick={() => setStep(step + 1)}
                  className="btn-primary flex-1 justify-center disabled:opacity-40 disabled:cursor-not-allowed">Continue <ChevronRight size={16} /></button>
              ) : (
                <button disabled={!canContinue() || busy} onClick={goToReview}
                  className="btn-primary flex-1 justify-center disabled:opacity-40">
                  {busy ? <><Loader2 size={16} className="animate-spin" /> Building card…</> : <>Review <ChevronRight size={16} /></>}
                </button>
              )}
            </div>
          </div>
        ) : (
          <div>
            <h1 className="font-syne font-bold text-2xl text-white mb-1">Review your request</h1>
            <p className="text-sm mb-5" style={{ color: 'var(--text-secondary)' }}>This is the card sellers will see. Edit if anything's off.</p>

            <div className="card mb-6">
              <h3 className="font-syne font-semibold text-white text-lg mb-3">{draft?.title}</h3>
              <div className="flex flex-wrap gap-1.5 mb-4">
                {a.data_types.map((t) => <span key={t} className="badge badge-blue">{dataTypeLabel(t)}</span>)}
                {a.rgpd_constraint && <span className="badge badge-violet">{rgpdLabel(a.rgpd_constraint)}</span>}
              </div>
              <div className="grid grid-cols-2 gap-3 text-sm font-dm">
                <div><p style={{ color: 'var(--text-muted)' }}>Volume</p><p className="text-white mt-0.5">{volumeLabel(a.volume)}</p></div>
                <div><p style={{ color: 'var(--text-muted)' }}>Intended use</p><p className="text-white mt-0.5">{useLabel(a.intended_use)}</p></div>
                <div><p style={{ color: 'var(--text-muted)' }}>Budget</p><p className="text-white mt-0.5">{budgetLabel(a.budget_range)}</p></div>
                {a.deadline && <div><p style={{ color: 'var(--text-muted)' }}>Deadline</p><p className="text-white mt-0.5">{a.deadline}</p></div>}
              </div>
              {a.free_text && <p className="text-sm mt-4 pt-4" style={{ color: 'var(--text-secondary)', borderTop: '1px solid var(--border)' }}>{a.free_text}</p>}
            </div>

            <div className="flex gap-3">
              <button onClick={() => setStep(0)} className="btn-ghost flex-1 justify-center"><ChevronLeft size={16} /> Edit answers</button>
              <button disabled={busy} onClick={handleSubmit} className="btn-primary flex-1 justify-center disabled:opacity-60">
                {busy ? <><Loader2 size={16} className="animate-spin" /> Submitting…</> : <><Send size={16} /> Submit request</>}
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  )
}
