'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { ShieldCheck, ShieldAlert, Loader2, AlertTriangle, ArrowRight, Lock } from 'lucide-react'
import Navbar from '@/components/layout/Navbar'
import ReportBody from '@/components/ui/ReportBody'
import { reportApi, QualityReport, getApiError } from '@/lib/services'

export default function ReportViewPage() {
  const params = useParams()
  const token = String(params.token)
  const [data, setData] = useState<QualityReport | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!token) return
    reportApi.get(token)
      .then(setData)
      .catch((err) => setError(getApiError(err)))
      .finally(() => setLoading(false))
  }, [token])

  const analysis = data?.report
  const quality = analysis?.steps?.quality_score
  const pii = analysis?.steps?.pii_scan
  const score = data?.quality_score ?? null

  return (
    <div className="min-h-screen" style={{ background: 'var(--bg-primary)' }}>
      <Navbar />

      <main className="max-w-2xl mx-auto px-6 pt-32 pb-20">
        {loading ? (
          <div className="flex justify-center py-20">
            <Loader2 size={30} className="animate-spin" style={{ color: 'var(--accent-blue)' }} />
          </div>
        ) : error ? (
          <div className="text-center py-16">
            <AlertTriangle size={26} className="mx-auto mb-3" style={{ color: 'var(--danger)' }} />
            <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>{error}</p>
          </div>
        ) : (
          <>
            <div className="mb-8">
              <span className="badge badge-blue mb-3"><ShieldCheck size={12} /> datrust quality report</span>
              <h1 className="font-syne font-bold text-2xl text-white truncate">{data?.filename ?? 'Your dataset'}</h1>
              <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
                Analysed {data?.created_at ? new Date(data.created_at).toLocaleDateString() : ''} · file discarded after processing
              </p>
            </div>

            <div className="card">
              {data?.status === 'failed' || !analysis?.parseable ? (
                <div className="text-center py-8">
                  <ShieldAlert size={24} className="mx-auto mb-2" style={{ color: '#F59E0B' }} />
                  <p className="font-syne font-semibold text-white mb-1">Couldn't analyse this file</p>
                  <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                    ZIP and non-tabular formats can't be structurally scanned. Try a CSV, JSON, Parquet or Excel file.
                  </p>
                </div>
              ) : (
                <ReportBody
                  score={score}
                  qualityLabel={quality?.label}
                  quality={quality}
                  pii={pii}
                  badge={
                    (score ?? 0) >= 60
                      ? <span className="badge badge-green"><ShieldCheck size={11} /> {quality?.label === 'verified' ? 'Verified' : 'Reviewed'}</span>
                      : <span className="badge badge-amber"><ShieldAlert size={11} /> Needs improvement</span>
                  }
                />
              )}
            </div>

            {/* Conversion CTA — every report ends here (spec §4) */}
            <div className="card mt-6 text-center" style={{ background: 'rgba(79,110,247,0.08)', border: '1px solid rgba(79,110,247,0.2)' }}>
              <h3 className="font-syne font-bold text-white text-lg mb-2">Ready to sell this dataset?</h3>
              <p className="text-sm mb-5" style={{ color: 'var(--text-secondary)' }}>
                List it on datrust — verified datasets get a quality badge, secure escrow payments, and RGPD-clean delivery.
              </p>
              <Link href="/auth/register" className="btn-primary justify-center inline-flex py-3 px-6">
                List this dataset on datrust <ArrowRight size={16} />
              </Link>
            </div>

            <p className="text-xs text-center mt-6 flex items-center justify-center gap-1.5" style={{ color: 'var(--text-muted)' }}>
              <Lock size={11} /> Your raw file was never stored. This report reflects the sample and metadata only.
            </p>
          </>
        )}
      </main>
    </div>
  )
}
