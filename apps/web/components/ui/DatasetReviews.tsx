'use client'
import { useEffect, useState } from 'react'
import { Star, Loader2, AlertCircle, Check, MessageSquare } from 'lucide-react'
import { reviewApi, Review, REVIEW_TAGS, getApiError } from '@/lib/services'
import { useAuth } from '@/context/AuthContext'

interface Props {
  datasetId: string
  sellerId: string
}

const tagLabel = (v: string) => REVIEW_TAGS.find((t) => t.value === v)?.label ?? v

function Stars({ value, size = 14 }: { value: number; size?: number }) {
  return (
    <span className="inline-flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} size={size} style={{ color: '#F59E0B' }} fill={n <= value ? '#F59E0B' : 'none'} />
      ))}
    </span>
  )
}

export default function DatasetReviews({ datasetId, sellerId }: Props) {
  const { user } = useAuth()
  const [reviews, setReviews] = useState<Review[]>([])
  const [loading, setLoading] = useState(true)
  const [eligible, setEligible] = useState<{ can_review: boolean; reason: string } | null>(null)

  // review form
  const [rating, setRating] = useState(0)
  const [tags, setTags] = useState<string[]>([])
  const [text, setText] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // seller response
  const [respondingId, setRespondingId] = useState<string | null>(null)
  const [responseText, setResponseText] = useState('')
  const [respBusy, setRespBusy] = useState(false)

  const isSeller = !!user && user.id === sellerId

  const load = () => {
    setLoading(true)
    reviewApi.list(datasetId).then(setReviews).catch(() => {}).finally(() => setLoading(false))
  }
  useEffect(() => { load() }, [datasetId])
  useEffect(() => {
    if (user && user.id !== sellerId) {
      reviewApi.eligibility(datasetId).then(setEligible).catch(() => setEligible(null))
    }
  }, [user, datasetId, sellerId])

  const toggleTag = (v: string) =>
    setTags((t) => (t.includes(v) ? t.filter((x) => x !== v) : [...t, v]))

  const submit = async () => {
    if (rating < 1) { setError('Please pick a star rating.'); return }
    setSubmitting(true); setError(null)
    try {
      await reviewApi.create(datasetId, { rating, tags, text: text || undefined })
      setEligible({ can_review: false, reason: 'Thanks for your review!' })
      setRating(0); setTags([]); setText('')
      load()
    } catch (err) { setError(getApiError(err)) }
    finally { setSubmitting(false) }
  }

  const submitResponse = async (reviewId: string) => {
    if (!responseText.trim()) return
    setRespBusy(true)
    try {
      await reviewApi.respond(reviewId, responseText.trim())
      setRespondingId(null); setResponseText('')
      load()
    } catch (err) { setError(getApiError(err)) }
    finally { setRespBusy(false) }
  }

  const avg = reviews.length ? reviews.reduce((s, r) => s + r.rating, 0) / reviews.length : 0

  return (
    <div className="space-y-6">
      {/* Summary */}
      <div className="card flex items-center gap-4">
        <div className="text-center">
          <p className="font-syne font-bold text-3xl text-white">{reviews.length ? avg.toFixed(1) : '—'}</p>
          <Stars value={Math.round(avg)} />
        </div>
        <div>
          <p className="font-dm font-semibold text-white">{reviews.length} review{reviews.length === 1 ? '' : 's'}</p>
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>From verified buyers only</p>
        </div>
      </div>

      {/* Review form */}
      {eligible?.can_review && (
        <div className="card">
          <h4 className="font-syne font-semibold text-white text-sm mb-3">Leave a review</h4>
          <div className="flex items-center gap-1 mb-3">
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} onClick={() => setRating(n)}>
                <Star size={26} style={{ color: '#F59E0B' }} fill={n <= rating ? '#F59E0B' : 'none'} />
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2 mb-3">
            {REVIEW_TAGS.map((t) => (
              <button key={t.value} onClick={() => toggleTag(t.value)}
                className="badge" style={{
                  background: tags.includes(t.value) ? 'rgba(79,110,247,0.15)' : 'var(--bg-secondary)',
                  color: tags.includes(t.value) ? 'var(--accent-blue)' : 'var(--text-secondary)',
                  border: `1px solid ${tags.includes(t.value) ? 'var(--accent-blue)' : 'var(--border)'}`,
                }}>
                {t.label}
              </button>
            ))}
          </div>
          <textarea className="input resize-none mb-3" rows={3} placeholder="Share your experience (optional)…"
            value={text} onChange={(e) => setText(e.target.value)} />
          {error && (
            <div className="flex items-center gap-2 p-2.5 rounded-lg text-xs font-dm mb-3"
              style={{ background: 'rgba(239,68,68,0.1)', color: '#FCA5A5' }}><AlertCircle size={13} /> {error}</div>
          )}
          <button onClick={submit} disabled={submitting} className="btn-primary justify-center disabled:opacity-60">
            {submitting ? <><Loader2 size={15} className="animate-spin" /> Submitting…</> : 'Submit review'}
          </button>
        </div>
      )}
      {eligible && !eligible.can_review && (
        <p className="text-xs flex items-center gap-1.5" style={{ color: 'var(--text-muted)' }}>
          <Check size={13} style={{ color: '#10B981' }} /> {eligible.reason}
        </p>
      )}

      {/* Review list */}
      {loading ? (
        <div className="flex justify-center py-8"><Loader2 size={22} className="animate-spin" style={{ color: 'var(--accent-blue)' }} /></div>
      ) : reviews.length === 0 ? (
        <p className="text-sm text-center py-6" style={{ color: 'var(--text-secondary)' }}>No reviews yet — be the first verified buyer to review.</p>
      ) : (
        <div className="space-y-4">
          {reviews.map((r) => (
            <div key={r.id} className="card">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <span className="font-dm font-medium text-white text-sm">{r.reviewer_name ?? 'Buyer'}</span>
                  <Stars value={r.rating} size={13} />
                </div>
                <span className="text-xs" style={{ color: 'var(--text-muted)' }}>{new Date(r.created_at).toLocaleDateString()}</span>
              </div>
              {r.tags.length > 0 && (
                <div className="flex flex-wrap gap-1.5 mb-2">
                  {r.tags.map((t) => <span key={t} className="badge badge-green">{tagLabel(t)}</span>)}
                </div>
              )}
              {r.text && <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>{r.text}</p>}

              {/* Seller response */}
              {r.seller_response ? (
                <div className="mt-3 pl-3 py-2" style={{ borderLeft: '2px solid var(--accent-blue)' }}>
                  <p className="text-xs font-dm font-semibold text-white mb-1 flex items-center gap-1.5"><MessageSquare size={11} /> Seller response</p>
                  <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>{r.seller_response}</p>
                </div>
              ) : isSeller ? (
                respondingId === r.id ? (
                  <div className="mt-3">
                    <textarea className="input resize-none mb-2" rows={2} placeholder="Respond once…"
                      value={responseText} onChange={(e) => setResponseText(e.target.value)} />
                    <div className="flex gap-2">
                      <button onClick={() => submitResponse(r.id)} disabled={respBusy} className="btn-primary text-xs disabled:opacity-60">
                        {respBusy ? <Loader2 size={13} className="animate-spin" /> : 'Post response'}
                      </button>
                      <button onClick={() => { setRespondingId(null); setResponseText('') }} className="btn-ghost text-xs">Cancel</button>
                    </div>
                  </div>
                ) : (
                  <button onClick={() => setRespondingId(r.id)} className="btn-ghost text-xs mt-3"><MessageSquare size={13} /> Respond</button>
                )
              ) : null}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
