'use client'
import { useEffect, useState } from 'react'
import { X, Loader2, MessageCircleQuestion, CheckCircle, AlertCircle } from 'lucide-react'
import { chatApi, DatasetQuestions, getApiError } from '@/lib/services'

interface Props {
  datasetId: string
  datasetTitle: string
  onClose: () => void
}

/**
 * Seller insights: what buyers asked Datia about this dataset. Questions the
 * listing could not answer come first, since each one is a gap in the
 * description that may be costing a sale. Anonymous by design.
 */
export default function BuyerQuestions({ datasetId, datasetTitle, onClose }: Props) {
  const [data, setData] = useState<DatasetQuestions | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setData(null); setError(null)
    chatApi.questions(datasetId).then(setData).catch((err) => setError(getApiError(err)))
  }, [datasetId])

  const unanswered = data?.questions.filter((q) => !q.answered) ?? []
  const answered = data?.questions.filter((q) => q.answered) ?? []
  const day = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })

  const list = (items: DatasetQuestions['questions'], ok: boolean) => (
    <ul className="space-y-1.5">
      {items.map((q, i) => (
        <li key={i} className="flex items-start gap-2 text-sm font-dm px-3 py-2 rounded-lg"
          style={{ background: 'var(--bg-card)', color: 'var(--text-secondary)' }}>
          {ok
            ? <CheckCircle size={14} className="mt-0.5 shrink-0" style={{ color: 'var(--success)' }} />
            : <AlertCircle size={14} className="mt-0.5 shrink-0" style={{ color: 'var(--accent-amber)' }} />}
          <span className="flex-1">{q.question}</span>
          <span className="text-[11px] shrink-0" style={{ color: 'var(--text-muted)' }}>{day(q.created_at)}</span>
        </li>
      ))}
    </ul>
  )

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/70" style={{ backdropFilter: 'blur(4px)' }} onClick={onClose} />

      <div className="relative w-full max-w-xl max-h-[88vh] overflow-y-auto rounded-2xl p-6"
        style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border)' }}>
        <div className="flex items-start gap-3 mb-5">
          <MessageCircleQuestion size={20} className="mt-0.5 shrink-0" style={{ color: 'var(--accent-blue)' }} />
          <div className="flex-1 min-w-0">
            <h2 className="font-syne font-bold text-white">What buyers ask Datia</h2>
            <p className="text-xs font-dm truncate" style={{ color: 'var(--text-muted)' }}>{datasetTitle}</p>
          </div>
          <button onClick={onClose} aria-label="Close" className="p-1 rounded hover:bg-white/10 transition-colors">
            <X size={16} style={{ color: 'var(--text-muted)' }} />
          </button>
        </div>

        {error ? (
          <p className="text-sm font-dm" style={{ color: 'var(--danger)' }}>{error}</p>
        ) : !data ? (
          <p className="text-sm font-dm flex items-center gap-2" style={{ color: 'var(--text-muted)' }}>
            <Loader2 size={14} className="animate-spin" /> Loading questions…
          </p>
        ) : data.total === 0 ? (
          <p className="text-sm font-dm" style={{ color: 'var(--text-secondary)' }}>
            No questions yet. When buyers ask Datia about this dataset, their questions appear here, anonymously.
          </p>
        ) : (
          <div className="space-y-5">
            <p className="text-sm font-dm" style={{ color: 'var(--text-secondary)' }}>
              {data.total} question{data.total === 1 ? '' : 's'} so far, {data.unanswered_total} that your listing could not answer.
            </p>
            {unanswered.length > 0 && (
              <div>
                <h3 className="font-syne font-semibold text-white text-sm mb-1">Your listing could not answer these</h3>
                <p className="text-xs font-dm mb-2" style={{ color: 'var(--text-muted)' }}>
                  Add the missing information to your description, then buyers get an answer next time.
                </p>
                {list(unanswered, false)}
              </div>
            )}
            {answered.length > 0 && (
              <div>
                <h3 className="font-syne font-semibold text-white text-sm mb-2">Answered from your listing</h3>
                {list(answered, true)}
              </div>
            )}
            {data.total > data.questions.length && (
              <p className="text-xs font-dm" style={{ color: 'var(--text-muted)' }}>Showing the {data.questions.length} most recent.</p>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
