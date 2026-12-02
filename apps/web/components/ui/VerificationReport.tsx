'use client'
import { useEffect, useState } from 'react'
import { X, ShieldCheck, ShieldAlert, Clock, RefreshCw, Loader2, AlertTriangle } from 'lucide-react'
import { datasetApi, VerificationResponse, getApiError } from '@/lib/services'
import ReportBody from '@/components/ui/ReportBody'
import EmbedBadge from '@/components/ui/EmbedBadge'

interface Props {
  datasetId: string
  datasetTitle: string
  onClose: () => void
  onChanged?: () => void
}

export default function VerificationReport({ datasetId, datasetTitle, onClose, onChanged }: Props) {
  const [data, setData] = useState<VerificationResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [rerunning, setRerunning] = useState(false)

  const load = async () => {
    setLoading(true)
    setError(null)
    try {
      setData(await datasetApi.getVerification(datasetId))
    } catch (err) {
      setError(getApiError(err))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [datasetId])

  const handleRerun = async () => {
    setRerunning(true)
    try {
      await datasetApi.triggerVerification(datasetId)
      onChanged?.()
      // Give the background task a moment, then refetch.
      setTimeout(load, 1500)
    } catch (err) {
      setError(getApiError(err))
    } finally {
      setRerunning(false)
    }
  }

  const report = data?.report
  const quality = report?.steps?.quality_score
  const pii = report?.steps?.pii_scan
  const status = data?.status
  const score = data?.quality_score ?? quality?.score ?? null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/70" style={{ backdropFilter: 'blur(4px)' }} onClick={onClose} />

      <div className="relative w-full max-w-2xl max-h-[88vh] overflow-y-auto rounded-2xl"
        style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border)' }}>

        {/* Header */}
        <div className="sticky top-0 z-10 px-6 py-4 flex items-center justify-between"
          style={{ background: 'var(--bg-secondary)', borderBottom: '1px solid var(--border)' }}>
          <div className="min-w-0">
            <h2 className="font-syne font-bold text-white text-lg truncate">Verification report</h2>
            <p className="text-xs truncate" style={{ color: 'var(--text-muted)' }}>{datasetTitle}</p>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={handleRerun} disabled={rerunning || loading}
              className="flex items-center gap-1.5 text-xs font-dm px-3 py-1.5 rounded-lg transition-colors disabled:opacity-40"
              style={{ background: 'rgba(79,110,247,0.12)', color: 'var(--accent-blue)' }}>
              {rerunning ? <Loader2 size={13} className="animate-spin" /> : <RefreshCw size={13} />}
              Re-run
            </button>
            <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-white/10 transition-colors">
              <X size={18} className="text-white" />
            </button>
          </div>
        </div>

        <div className="p-6 space-y-6">
          {loading ? (
            <div className="flex justify-center py-16">
              <Loader2 size={28} className="animate-spin" style={{ color: 'var(--accent-blue)' }} />
            </div>
          ) : error ? (
            <div className="text-center py-10">
              <AlertTriangle size={24} className="mx-auto mb-2" style={{ color: 'var(--danger)' }} />
              <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>{error}</p>
            </div>
          ) : status === 'pending' || (!report && status !== 'rejected') ? (
            <div className="text-center py-12">
              <Clock size={28} className="mx-auto mb-3" style={{ color: '#F59E0B' }} />
              <p className="font-syne font-semibold text-white mb-1">Verification in progress</p>
              <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                The pipeline is scanning your dataset. This usually takes under a minute — re-run to refresh.
              </p>
            </div>
          ) : (
            <ReportBody
              score={score}
              qualityLabel={quality?.label}
              note={report?.rejection_reason}
              quality={quality}
              pii={pii}
              badge={
                status === 'rejected' ? (
                  <span className="badge badge-red"><ShieldAlert size={11} /> Rejected</span>
                ) : status === 'verified' || status === 'published' ? (
                  <span className="badge badge-green"><ShieldCheck size={11} /> Verified</span>
                ) : (
                  <span className="badge badge-amber"><Clock size={11} /> {status}</span>
                )
              }
            />
          )}

          {/* Embeddable badge — only for verified/published datasets (spec §15) */}
          {!loading && !error && (status === 'verified' || status === 'published') && (
            <div className="pt-6 mt-2" style={{ borderTop: '1px solid var(--border)' }}>
              <EmbedBadge datasetId={datasetId} datasetTitle={datasetTitle} />
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
