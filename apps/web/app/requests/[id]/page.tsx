'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { Loader2, AlertCircle, Users, Clock, Check, Hand, ShieldCheck } from 'lucide-react'
import Navbar from '@/components/layout/Navbar'
import { requestApi, DatasetRequest, getApiError } from '@/lib/services'
import { useAuth } from '@/context/AuthContext'
import { dataTypeLabel, volumeLabel, useLabel, rgpdLabel, budgetLabel } from '@/lib/requestTaxonomy'

export default function RequestDetailPage() {
  const params = useParams()
  const id = String(params.id)
  const { user } = useAuth()
  const [req, setReq] = useState<DatasetRequest | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [message, setMessage] = useState('')
  const [responding, setResponding] = useState(false)
  const [responded, setResponded] = useState(false)
  const [respondError, setRespondError] = useState<string | null>(null)

  useEffect(() => {
    if (!id) return
    requestApi.get(id)
      .then(setReq)
      .catch((err) => setError(getApiError(err)))
      .finally(() => setLoading(false))
  }, [id])

  const isSeller = user?.role === 'seller' || user?.role === 'both'

  const handleRespond = async () => {
    setResponding(true); setRespondError(null)
    try {
      await requestApi.respond(id, { message: message || undefined })
      setResponded(true)
    } catch (err) {
      setRespondError(getApiError(err))
    } finally {
      setResponding(false)
    }
  }

  return (
    <div className="min-h-screen" style={{ background: 'var(--bg-primary)' }}>
      <Navbar />
      <main className="max-w-2xl mx-auto px-6 pt-28 pb-20">
        {loading ? (
          <div className="flex justify-center py-16"><Loader2 size={28} className="animate-spin" style={{ color: 'var(--accent-blue)' }} /></div>
        ) : error || !req ? (
          <div className="text-center py-16">
            <AlertCircle size={26} className="mx-auto mb-3" style={{ color: 'var(--danger)' }} />
            <p className="text-sm mb-4" style={{ color: 'var(--text-secondary)' }}>{error ?? 'Request not found'}</p>
            <Link href="/requests" className="btn-secondary">← Back to the board</Link>
          </div>
        ) : (
          <>
            <Link href="/requests" className="text-sm font-dm mb-4 inline-block" style={{ color: 'var(--text-muted)' }}>← Request board</Link>

            <div className="card mb-6">
              {req.status === 'fulfilled' && <span className="badge badge-green mb-3"><Check size={11} /> Fulfilled</span>}
              <h1 className="font-syne font-bold text-2xl text-white mb-4">{req.title}</h1>

              <div className="flex flex-wrap gap-1.5 mb-5">
                {(req.data_types || []).map((t) => <span key={t} className="badge badge-blue">{dataTypeLabel(t)}</span>)}
                {req.rgpd_constraint && <span className="badge badge-violet"><ShieldCheck size={11} /> {rgpdLabel(req.rgpd_constraint)}</span>}
              </div>

              <div className="grid grid-cols-2 gap-4 text-sm font-dm">
                <div><p style={{ color: 'var(--text-muted)' }}>Domain</p><p className="text-white mt-0.5">{req.domain}</p></div>
                <div><p style={{ color: 'var(--text-muted)' }}>Volume</p><p className="text-white mt-0.5">{volumeLabel(req.volume) ?? '—'}</p></div>
                <div><p style={{ color: 'var(--text-muted)' }}>Intended use</p><p className="text-white mt-0.5">{useLabel(req.intended_use) ?? '—'}</p></div>
                <div><p style={{ color: 'var(--text-muted)' }}>Budget</p><p className="text-white mt-0.5">{budgetLabel(req.budget_range) ?? '—'}</p></div>
              </div>

              {req.free_text && (
                <p className="text-sm mt-5 pt-5 leading-relaxed" style={{ color: 'var(--text-secondary)', borderTop: '1px solid var(--border)' }}>
                  {req.free_text}
                </p>
              )}

              <div className="flex items-center gap-4 mt-5 pt-5 text-xs font-dm" style={{ borderTop: '1px solid var(--border)', color: 'var(--text-secondary)' }}>
                <span className="flex items-center gap-1.5"><Users size={12} /> {req.response_count} response{req.response_count === 1 ? '' : 's'}</span>
                {req.deadline && <span className="flex items-center gap-1.5"><Clock size={12} /> Needed {req.deadline}</span>}
              </div>
            </div>

            {/* Seller response */}
            {req.status === 'published' && (
              <div className="card">
                <h3 className="font-syne font-semibold text-white mb-1 flex items-center gap-2"><Hand size={16} style={{ color: 'var(--accent-blue)' }} /> I have this dataset</h3>
                {responded ? (
                  <div className="flex items-center gap-2 mt-3 p-3 rounded-xl text-sm font-dm"
                    style={{ background: 'rgba(16,185,129,0.1)', border: '1px solid rgba(16,185,129,0.2)', color: '#6EE7B7' }}>
                    <Check size={15} /> Response sent — the buyer has been notified through datrust.
                  </div>
                ) : !user ? (
                  <p className="text-sm mt-2" style={{ color: 'var(--text-secondary)' }}>
                    <Link href="/auth/login" className="underline" style={{ color: 'var(--accent-blue)' }}>Sign in</Link> as a seller to respond.
                  </p>
                ) : !isSeller ? (
                  <p className="text-sm mt-2" style={{ color: 'var(--text-secondary)' }}>Only seller accounts can respond to requests.</p>
                ) : (
                  <>
                    <p className="text-sm mt-1 mb-3" style={{ color: 'var(--text-secondary)' }}>
                      Tell the buyer what you have. Contact stays on-platform — no direct messaging.
                    </p>
                    {respondError && (
                      <div className="flex items-center gap-2 p-3 rounded-xl text-sm font-dm mb-3"
                        style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.2)', color: '#FCA5A5' }}>
                        <AlertCircle size={15} /> {respondError}
                      </div>
                    )}
                    <textarea className="input resize-none mb-3" rows={3}
                      placeholder="e.g. I have a 200k-row French NLP corpus, RGPD-clean, CSV…"
                      value={message} onChange={(e) => setMessage(e.target.value)} />
                    <button disabled={responding} onClick={handleRespond} className="btn-primary justify-center disabled:opacity-60">
                      {responding ? <><Loader2 size={16} className="animate-spin" /> Sending…</> : <><Hand size={16} /> I have this</>}
                    </button>
                  </>
                )}
              </div>
            )}
          </>
        )}
      </main>
    </div>
  )
}
