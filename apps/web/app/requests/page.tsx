'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Plus, Loader2, ClipboardList, Users, Clock } from 'lucide-react'
import Navbar from '@/components/layout/Navbar'
import { requestApi, DatasetRequest, getApiError } from '@/lib/services'
import {
  CATEGORIES, INTENDED_USES, BUDGET_RANGES,
  dataTypeLabel, volumeLabel, useLabel, budgetLabel,
} from '@/lib/requestTaxonomy'

/* A different mascot from the homepage robot — a rounder "concierge" bot holding a
   clipboard, on-theme for the request board. */
function RequestBot() {
  return (
    <svg width="150" height="132" viewBox="0 0 150 132" fill="none" xmlns="http://www.w3.org/2000/svg"
      className="animate-float" style={{ animationDuration: '5.5s' }}>
      {/* curved antenna */}
      <path d="M62 24 C 60 12, 72 12, 74 5" stroke="#7BC79E" strokeWidth="3" fill="none" strokeLinecap="round" />
      <circle cx="75" cy="4" r="5.5" fill="#7BC79E" />
      {/* side ears */}
      <rect x="20" y="42" width="9" height="20" rx="4.5" fill="#5D52C9" />
      <rect x="95" y="42" width="9" height="20" rx="4.5" fill="#5D52C9" />
      {/* head — rounded, sage (home bot is purple/boxy) */}
      <rect x="28" y="22" width="68" height="52" rx="24" fill="#7BC79E" />
      <rect x="28" y="22" width="68" height="52" rx="24" fill="#ffffff" fillOpacity="0.12" />
      {/* visor */}
      <rect x="40" y="36" width="44" height="26" rx="13" fill="#14132A" />
      <circle cx="55" cy="49" r="5.5" fill="#F5A623" />
      <circle cx="73" cy="49" r="5.5" fill="#F5A623" />
      <path d="M56 60 q6 5 12 0" stroke="#7BC79E" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      {/* body */}
      <rect x="36" y="76" width="52" height="36" rx="15" fill="#5D52C9" />
      <rect x="48" y="86" width="28" height="16" rx="5" fill="#14132A" />
      <rect x="53" y="92" width="18" height="4" rx="2" fill="#F5A623" opacity="0.85" />
      {/* arm reaching to the clipboard */}
      <path d="M86 92 q16 2 20 -6" stroke="#5D52C9" strokeWidth="9" strokeLinecap="round" fill="none" />
      {/* clipboard with a checklist */}
      <g transform="rotate(-7 118 84)">
        <rect x="104" y="60" width="38" height="48" rx="6" fill="#F4F2FC" stroke="#5D52C9" strokeWidth="2.5" />
        <rect x="115" y="55" width="16" height="9" rx="3" fill="#5D52C9" />
        <path d="M110 74 l3 3 5 -6" stroke="#7BC79E" strokeWidth="2.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <line x1="121" y1="74" x2="135" y2="74" stroke="#8A87A5" strokeWidth="2.5" strokeLinecap="round" />
        <path d="M110 86 l3 3 5 -6" stroke="#7BC79E" strokeWidth="2.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <line x1="121" y1="86" x2="135" y2="86" stroke="#8A87A5" strokeWidth="2.5" strokeLinecap="round" />
        <line x1="110" y1="98" x2="135" y2="98" stroke="#C9C4F5" strokeWidth="2.5" strokeLinecap="round" />
      </g>
    </svg>
  )
}

export default function RequestBoardPage() {
  const [items, setItems] = useState<DatasetRequest[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [domain, setDomain] = useState('')
  const [use, setUse] = useState('')
  const [budget, setBudget] = useState('')

  useEffect(() => {
    setLoading(true)
    requestApi.browse({
      domain: domain || undefined,
      intended_use: use || undefined,
      budget_range: budget || undefined,
    })
      .then((res) => setItems(res.items))
      .catch((err) => setError(getApiError(err)))
      .finally(() => setLoading(false))
  }, [domain, use, budget])

  return (
    <div className="min-h-screen" style={{ background: 'var(--bg-primary)' }}>
      <Navbar />
      <main className="max-w-5xl mx-auto px-6 pt-28 pb-20">
        <div className="flex items-start justify-between gap-4 mb-8 flex-wrap">
          <div>
            <span className="badge badge-blue mb-3"><ClipboardList size={12} /> Demand board</span>
            <h1 className="font-syne font-bold text-3xl text-white mb-2">What buyers are looking for</h1>
            <p className="text-sm max-w-xl" style={{ color: 'var(--text-secondary)' }}>
              Open requests from buyers who need data. Have a matching dataset? Respond through the platform.
            </p>
            <Link href="/requests/new" className="btn-primary py-2.5 mt-5 inline-flex"><Plus size={16} /> Post a request</Link>
          </div>
          <div className="hidden sm:block shrink-0"><RequestBot /></div>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap gap-3 mb-6">
          <select className="input max-w-[180px]" value={domain} onChange={(e) => setDomain(e.target.value)}>
            <option value="">All domains</option>
            {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <select className="input max-w-[200px]" value={use} onChange={(e) => setUse(e.target.value)}>
            <option value="">Any use</option>
            {INTENDED_USES.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
          <select className="input max-w-[180px]" value={budget} onChange={(e) => setBudget(e.target.value)}>
            <option value="">Any budget</option>
            {BUDGET_RANGES.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </div>

        {loading ? (
          <div className="flex justify-center py-16"><Loader2 size={28} className="animate-spin" style={{ color: 'var(--accent-blue)' }} /></div>
        ) : error ? (
          <div className="card text-center py-8"><p className="text-sm" style={{ color: 'var(--text-secondary)' }}>{error}</p></div>
        ) : items.length === 0 ? (
          <div className="card text-center py-14">
            <ClipboardList size={30} className="mx-auto mb-3" style={{ color: 'var(--text-muted)' }} />
            <p className="font-syne font-semibold text-white mb-1">No open requests yet</p>
            <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>Be the first to tell sellers what data you need — use “Post a request” above.</p>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 gap-4">
            {items.map((r) => (
              <Link key={r.id} href={`/requests/${r.id}`} className="card group block hover:border-blue-500/40 transition-colors">
                <h3 className="font-syne font-semibold text-white mb-3 group-hover:text-blue-400 transition-colors">{r.title}</h3>
                <div className="flex flex-wrap gap-1.5 mb-4">
                  {(r.data_types || []).map((t) => <span key={t} className="badge badge-blue">{dataTypeLabel(t)}</span>)}
                </div>
                <div className="flex items-center gap-3 text-xs font-mono flex-wrap" style={{ color: 'var(--text-muted)' }}>
                  {r.volume && <span>{volumeLabel(r.volume)}</span>}
                  {r.intended_use && <><span>·</span><span>{useLabel(r.intended_use)}</span></>}
                  {r.budget_range && <><span>·</span><span>{budgetLabel(r.budget_range)}</span></>}
                </div>
                <div className="flex items-center gap-4 mt-4 pt-4 text-xs font-dm" style={{ borderTop: '1px solid var(--border)', color: 'var(--text-secondary)' }}>
                  <span className="flex items-center gap-1.5"><Users size={12} /> {r.response_count} response{r.response_count === 1 ? '' : 's'}</span>
                  {r.deadline && <span className="flex items-center gap-1.5"><Clock size={12} /> {r.deadline}</span>}
                </div>
              </Link>
            ))}
          </div>
        )}
      </main>
    </div>
  )
}
