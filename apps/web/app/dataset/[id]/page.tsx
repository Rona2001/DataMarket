'use client'
import { useState, useEffect } from 'react'
import Link from 'next/link'
import {
  ChevronRight, ShieldCheck, Star, Download, Lock,
  FileText, BarChart3, Eye, Calendar, Loader2, AlertCircle, Heart
} from 'lucide-react'
import Navbar from '@/components/layout/Navbar'
import DatasetBadges from '@/components/ui/DatasetBadges'
import SamplePreview from '@/components/ui/SamplePreview'
import DatasetReviews from '@/components/ui/DatasetReviews'
import { useDataset, usePurchase } from '@/hooks/useApi'
import { formatBytes, favoriteApi, purchaseApi } from '@/lib/services'
import CheckoutModal from '@/components/ui/CheckoutModal'
import { qualityColor, qualityGrade } from '@/lib/quality'
import { useAuth } from '@/context/AuthContext'

/* A third distinct mascot — an "inspector" bot with a magnifying glass, on-theme
   for a verified-data page (different from the purple home bot and sage requests bot). */
function InspectorBot() {
  return (
    <svg width="140" height="116" viewBox="0 0 140 116" fill="none" xmlns="http://www.w3.org/2000/svg"
      className="animate-float mx-auto" style={{ animationDuration: '5s' }}>
      {/* arm reaching to the magnifying glass */}
      <path d="M82 82 q-16 -4 -26 -20" stroke="#5D52C9" strokeWidth="10" strokeLinecap="round" fill="none" />
      {/* magnifying glass */}
      <circle cx="34" cy="42" r="18" fill="#7BC79E" fillOpacity="0.22" />
      <circle cx="34" cy="42" r="18" fill="none" stroke="#5D52C9" strokeWidth="6" />
      <path d="M28 36 q6 -4 12 0" stroke="#ffffff" strokeWidth="2.5" fill="none" strokeLinecap="round" opacity="0.7" />
      <line x1="47" y1="55" x2="58" y2="66" stroke="#5D52C9" strokeWidth="7" strokeLinecap="round" />
      {/* side bolts */}
      <rect x="66" y="40" width="8" height="18" rx="4" fill="#5D52C9" />
      <rect x="122" y="40" width="8" height="18" rx="4" fill="#5D52C9" />
      {/* head — amber, distinct from the other bots */}
      <rect x="74" y="22" width="52" height="44" rx="18" fill="#F5A623" />
      <rect x="74" y="22" width="52" height="44" rx="18" fill="#ffffff" fillOpacity="0.12" />
      {/* visor */}
      <rect x="84" y="34" width="32" height="20" rx="10" fill="#14132A" />
      <circle cx="95" cy="44" r="4" fill="#7BC79E" />
      <circle cx="107" cy="44" r="4" fill="#7BC79E" />
      {/* body */}
      <rect x="82" y="68" width="40" height="30" rx="12" fill="#5D52C9" />
      <rect x="92" y="76" width="20" height="12" rx="4" fill="#14132A" />
      <circle cx="102" cy="82" r="3" fill="#F5A623" />
    </svg>
  )
}

export default function DatasetDetailPage({ params }: { params: { id: string } }) {
  const { dataset, loading, error } = useDataset(params.id)
  const { purchase, loading: purchasing } = usePurchase()
  const { user } = useAuth()
  const [tab, setTab] = useState('overview')
  const [saved, setSaved] = useState(false)
  const [purchaseDone, setPurchaseDone] = useState(false)
  const [purchaseError, setPurchaseError] = useState<string | null>(null)
  const [purchaseId, setPurchaseId] = useState<string | null>(null)
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null)
  const [checkout, setCheckout] = useState<{ clientSecret: string; amount: number } | null>(null)

  useEffect(() => {
    if (!user) return
    favoriteApi.ids().then((ids) => setSaved(ids.includes(params.id))).catch(() => {})
  }, [user, params.id])

  const toggleFavorite = async () => {
    if (!user) { window.location.href = '/auth/login'; return }
    const next = !saved
    setSaved(next)
    try {
      next ? await favoriteApi.add(params.id) : await favoriteApi.remove(params.id)
    } catch {
      setSaved(!next) // revert on failure
    }
  }

  const handlePurchase = async () => {
    if (!user) { window.location.href = '/auth/login'; return }
    setPurchaseError(null)
    try {
      const result = await purchase(params.id)
      setPurchaseId(result.purchase_id)
      if (result.is_free) {
        setDownloadUrl(result.signed_url ?? null)
        setPurchaseDone(true)
      } else if (result.client_secret) {
        setCheckout({ clientSecret: result.client_secret, amount: result.amount_eur ?? dataset?.price ?? 0 })
      }
    } catch (err: any) {
      setPurchaseError(err.message)
    }
  }

  const handleDownload = async () => {
    if (downloadUrl) { window.open(downloadUrl, '_blank'); return }
    if (!purchaseId) return
    try {
      const res = await purchaseApi.getDownloadUrl(purchaseId)
      const url = res.signed_url ?? res.download_url ?? null
      setDownloadUrl(url)
      if (url) window.open(url, '_blank')
    } catch (err: any) {
      // The webhook may still be finalizing the payment — tell the user to retry
      setPurchaseError(err?.response?.data?.detail ?? 'Your download is being prepared — try again in a few seconds.')
    }
  }

  if (loading) return (
    <main style={{ background: 'var(--bg-primary)', minHeight: '100vh' }}>
      <Navbar />
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 size={40} className="animate-spin" style={{ color: 'var(--accent-blue)' }} />
      </div>
    </main>
  )

  if (error || !dataset) return (
    <main style={{ background: 'var(--bg-primary)', minHeight: '100vh' }}>
      <Navbar />
      <div className="flex flex-col items-center justify-center min-h-screen gap-4">
        <AlertCircle size={40} style={{ color: 'var(--danger)' }} />
        <p className="text-white text-lg">Dataset not found</p>
        <Link href="/browse" className="btn-secondary">← Back to Browse</Link>
      </div>
    </main>
  )

  const quality = dataset.quality_score ?? 0
  const qColor = qualityColor(quality)

  return (
    <main style={{ background: 'var(--bg-primary)', minHeight: '100vh' }}>
      <Navbar />
      <div className="pt-20">
        <div style={{ background: 'var(--bg-secondary)', borderBottom: '1px solid var(--border)' }}>
          <div className="max-w-7xl mx-auto px-6 py-3 flex items-center gap-2 text-sm font-dm" style={{ color: 'var(--text-muted)' }}>
            <Link href="/browse" className="hover:text-white transition-colors">Browse</Link>
            <ChevronRight size={14} />
            <span className="badge badge-blue">{dataset.category}</span>
            <ChevronRight size={14} />
            <span style={{ color: 'var(--text-secondary)' }} className="truncate">{dataset.title}</span>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-6 py-8">
          <div className="flex gap-8 items-start">
            {/* Left */}
            <div className="flex-1 min-w-0">
              <div className="mb-6">
                <div className="flex flex-wrap gap-2 mb-4">
                  <span className="badge badge-blue">{dataset.category}</span>
                  <span className="badge" style={{ background: 'rgba(148,163,184,0.1)', color: 'var(--text-secondary)' }}>{dataset.format}</span>
                  {(dataset.status === 'verified' || dataset.status === 'published') && <span className="badge badge-green"><ShieldCheck size={11} /> Verified</span>}
                  <DatasetBadges
                    piiRiskLevel={dataset.pii_risk_level}
                    licenseType={dataset.license_type}
                    status={dataset.status}
                  />
                </div>
                <h1 className="font-syne font-bold text-3xl text-white mb-4">{dataset.title}</h1>
                <div className="flex items-center gap-4 flex-wrap">
                  <div className="flex items-center gap-2">
                    <div className="w-9 h-9 rounded-full flex items-center justify-center font-bold text-white text-sm"
                      style={{ background: 'var(--accent-gradient)' }}>
                      {(dataset.seller_name ?? 'S')[0]}
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5">
                        <Link href={`/seller/${dataset.seller_id}`} className="text-sm font-dm font-medium text-white hover:text-blue-400 transition-colors">
                          {dataset.seller_name ?? 'Seller'}
                        </Link>
                        <ShieldCheck size={14} style={{ color: 'var(--accent-blue)' }} />
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 ml-auto">
                    <button onClick={toggleFavorite} className="btn-ghost p-2" title={saved ? 'Remove from favourites' : 'Add to favourites'}>
                      <Heart size={18} style={{ color: saved ? '#F5A623' : 'var(--text-muted)', fill: saved ? '#F5A623' : 'none' }} />
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1 mb-6 p-1 rounded-xl w-fit" style={{ background: 'var(--bg-card)', border: '1px solid var(--border)' }}>
                {[{ id: 'overview', label: 'Overview' }, { id: 'reviews', label: 'Reviews' }].map((t) => (
                  <button key={t.id} onClick={() => setTab(t.id)}
                    className="px-4 py-2 rounded-lg text-sm font-dm font-medium transition-all"
                    style={{ background: tab === t.id ? 'var(--accent-blue)' : 'transparent', color: tab === t.id ? 'white' : 'var(--text-secondary)' }}>
                    {t.label}
                  </button>
                ))}
              </div>

              {tab === 'overview' && (
                <div className="space-y-6">
                  <div className="card">
                    <h3 className="font-syne font-semibold text-white mb-3">Description</h3>
                    <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>{dataset.description}</p>
                  </div>

                  {/* Sample-first checkout: the preview is the centre of the buying flow (spec §6) */}
                  <SamplePreview previewUrl={dataset.preview_url} sampleUrl={dataset.sample_url} />

                  <div className="card">
                    <h3 className="font-syne font-semibold text-white mb-4">Dataset Stats</h3>
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                      {[
                        { icon: FileText, label: 'Rows', value: dataset.row_count?.toLocaleString() ?? '—' },
                        { icon: BarChart3, label: 'Columns', value: dataset.column_count?.toString() ?? '—' },
                        { icon: Download, label: 'File size', value: formatBytes(dataset.file_size_bytes) },
                        { icon: FileText, label: 'Format', value: dataset.format },
                        { icon: Calendar, label: 'Updated', value: dataset.updated_at ? new Date(dataset.updated_at).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' }) : '—' },
                        { icon: Eye, label: 'Views', value: dataset.view_count.toString() },
                      ].map(({ icon: Icon, label, value }) => (
                        <div key={label} className="p-3 rounded-xl" style={{ background: 'var(--bg-primary)', border: '1px solid var(--border)' }}>
                          <div className="flex items-center gap-2 mb-2">
                            <Icon size={14} style={{ color: 'var(--accent-blue)' }} />
                            <span className="text-xs font-dm" style={{ color: 'var(--text-muted)' }}>{label}</span>
                          </div>
                          <span className="text-sm font-mono font-semibold text-white">{value}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                  {dataset.tags?.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {dataset.tags.map((t: string) => (
                        <span key={t} className="badge badge-blue">{t}</span>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {tab === 'reviews' && (
                <DatasetReviews datasetId={dataset.id} sellerId={dataset.seller_id} />
              )}
            </div>

            {/* Right sticky purchase box */}
            <div className="hidden lg:block w-80 flex-shrink-0 sticky top-24">
              <div className="card glow-blue">
                <div className="flex items-end gap-2 mb-4">
                  <span className="font-syne font-bold text-4xl" style={{ color: dataset.price === 0 ? '#10B981' : 'var(--accent-blue)' }}>
                    {dataset.price === 0 ? 'Free' : `€${dataset.price}`}
                  </span>
                  {dataset.price > 0 && <span className="text-sm mb-1.5" style={{ color: 'var(--text-muted)' }}>/dataset</span>}
                </div>

                {quality > 0 && (
                  <div className="flex items-center gap-4 mb-5 p-4 rounded-xl" style={{ background: 'var(--bg-secondary)' }}>
                    <div className="relative w-16 h-16">
                      <svg className="w-full h-full -rotate-90" viewBox="0 0 36 36">
                        <circle cx="18" cy="18" r="15.9" fill="none" stroke="var(--border)" strokeWidth="2.5" />
                        <circle cx="18" cy="18" r="15.9" fill="none" stroke={qColor} strokeWidth="2.5"
                          strokeDasharray={`${quality} 100`} strokeLinecap="round" />
                      </svg>
                      <div className="absolute inset-0 flex items-center justify-center">
                        <span className="font-mono font-bold text-sm" style={{ color: qColor }}>{quality}</span>
                      </div>
                    </div>
                    <div>
                      <p className="font-dm font-semibold text-white text-sm">
                        Quality Score · Grade <span style={{ color: qColor }}>{qualityGrade(quality)}</span>
                      </p>
                      <div className="flex flex-wrap gap-1.5 mt-1.5">
                        <DatasetBadges
                          piiRiskLevel={dataset.pii_risk_level}
                          licenseType={dataset.license_type}
                          status={dataset.status}
                          showLicence={false}
                          size={10}
                        />
                      </div>
                    </div>
                  </div>
                )}

                {purchaseError && (
                  <div className="p-3 rounded-xl mb-3 text-xs font-dm flex items-center gap-2"
                    style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.2)', color: '#FCA5A5' }}>
                    <AlertCircle size={13} />{purchaseError}
                  </div>
                )}

                {purchaseDone ? (
                  <button onClick={handleDownload} className="btn-primary w-full justify-center mb-3 py-3.5 text-base">
                    <Download size={18} /> Download Dataset
                  </button>
                ) : (
                  <button onClick={handlePurchase} disabled={purchasing}
                    className="btn-primary w-full justify-center mb-3 py-3.5 text-base disabled:opacity-60">
                    {purchasing
                      ? <><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />Processing...</>
                      : <><Lock size={16} />{dataset.price === 0 ? 'Download Free' : 'Purchase Securely'}</>
                    }
                  </button>
                )}

                <div className="mt-6 pt-5" style={{ borderTop: '1px solid var(--border)' }}>
                  <InspectorBot />
                  <p className="text-center text-xs font-dm mt-2" style={{ color: 'var(--text-muted)' }}>
                    Every dataset is scanned and scored before it goes live.
                  </p>
                  <Link href="/trust"
                    className="block text-center text-xs font-dm mt-2.5 hover:underline"
                    style={{ color: 'var(--accent-blue)' }}>
                    How scoring, refunds and licences work
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {checkout && dataset && (
        <CheckoutModal
          clientSecret={checkout.clientSecret}
          amount={checkout.amount}
          title={dataset.title}
          onClose={() => setCheckout(null)}
          onSuccess={() => { setCheckout(null); setPurchaseDone(true) }}
        />
      )}
    </main>
  )
}
