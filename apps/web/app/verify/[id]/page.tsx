'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { ShieldCheck, ShieldAlert, Loader2, ArrowRight, ExternalLink } from 'lucide-react'
import Navbar from '@/components/layout/Navbar'
import ReportBody from '@/components/ui/ReportBody'
import { datasetApi, Dataset, getApiError } from '@/lib/services'
import { API_BASE } from '@/lib/api'

export default function VerifyPage() {
  const params = useParams()
  const id = String(params.id)
  const [dataset, setDataset] = useState<Dataset | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!id) return
    datasetApi.getById(id)
      .then(setDataset)
      .catch((err) => setError(getApiError(err)))
      .finally(() => setLoading(false))
  }, [id])

  const report = dataset?.verification_report
  const quality = report?.steps?.quality_score
  const pii = report?.steps?.pii_scan
  const score = dataset?.quality_score ?? null
  const badgeUrl = `${API_BASE}/api/v1/badge/${id}.svg`

  return (
    <div className="min-h-screen" style={{ background: 'var(--bg-primary)' }}>
      <Navbar />
      <main className="max-w-2xl mx-auto px-6 pt-28 pb-20">
        {loading ? (
          <div className="flex justify-center py-20"><Loader2 size={30} className="animate-spin" style={{ color: 'var(--accent-blue)' }} /></div>
        ) : error || !dataset ? (
          <div className="text-center py-16">
            <ShieldAlert size={26} className="mx-auto mb-3" style={{ color: '#F59E0B' }} />
            <p className="font-syne font-semibold text-white mb-1">Verification not available</p>
            <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
              This dataset isn't published on datrust, so its verification can't be shown.
            </p>
          </div>
        ) : (
          <>
            <div className="mb-6">
              <span className="badge badge-blue mb-3"><ShieldCheck size={12} /> datrust verification</span>
              <h1 className="font-syne font-bold text-2xl text-white">{dataset.title}</h1>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={badgeUrl} alt={`Verified on datrust — ${dataset.title}`} height={22} className="mt-3" />
            </div>

            <div className="card">
              {report ? (
                <ReportBody
                  score={score}
                  qualityLabel={quality?.label}
                  quality={quality}
                  pii={pii}
                  badge={
                    (score ?? 0) >= 60
                      ? <span className="badge badge-green"><ShieldCheck size={11} /> Verified</span>
                      : <span className="badge badge-amber"><ShieldAlert size={11} /> Needs improvement</span>
                  }
                />
              ) : (
                <p className="text-sm text-center py-6" style={{ color: 'var(--text-secondary)' }}>
                  No detailed verification report is available for this dataset.
                </p>
              )}
            </div>

            <div className="card mt-6 text-center" style={{ background: 'rgba(79,110,247,0.08)', border: '1px solid rgba(79,110,247,0.2)' }}>
              <p className="text-sm mb-4" style={{ color: 'var(--text-secondary)' }}>
                This verification was produced by datrust's automated pipeline — PII scan, quality scoring and RGPD checks.
              </p>
              <Link href={`/dataset/${id}`} className="btn-primary justify-center inline-flex py-3 px-6">
                View the dataset <ArrowRight size={16} />
              </Link>
            </div>

            <p className="text-xs text-center mt-6 flex items-center justify-center gap-1.5" style={{ color: 'var(--text-muted)' }}>
              <ExternalLink size={11} /> Embed this badge from your seller dashboard.
            </p>
          </>
        )}
      </main>
    </div>
  )
}
