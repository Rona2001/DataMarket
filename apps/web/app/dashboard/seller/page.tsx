'use client'
import { useState, useEffect } from 'react'
import Link from 'next/link'
import { Award, ArrowUpRight, ChevronDown, TrendingUp, Plus, Eye, Edit3, CheckCircle, Clock, AlertCircle, Loader2, ShieldCheck, Trash2, MessageCircleQuestion } from 'lucide-react'
import Navbar from '@/components/layout/Navbar'
import MascotRobot from '@/components/ui/MascotRobot'
import Avatar from '@/components/ui/Avatar'
import DashboardToggle from '@/components/ui/DashboardToggle'
import { useMyDatasets } from '@/hooks/useApi'
import { datasetApi, sellerApi, formatBytes } from '@/lib/services'
import { useAuth } from '@/context/AuthContext'
import VerificationReport from '@/components/ui/VerificationReport'
import BuyerQuestions from '@/components/ui/BuyerQuestions'

export default function SellerDashboardPage() {
  const { user } = useAuth()
  const { datasets, loading, error, refetch } = useMyDatasets()
  const [actionLoading, setActionLoading] = useState<string | null>(null)
  const [reportFor, setReportFor] = useState<{ id: string; title: string } | null>(null)
  const [questionsFor, setQuestionsFor] = useState<{ id: string; title: string } | null>(null)
  const [payout, setPayout] = useState<{ onboarded: boolean; payouts_enabled: boolean } | null>(null)
  const [onboarding, setOnboarding] = useState(false)
  const [payoutError, setPayoutError] = useState<string | null>(null)

  useEffect(() => {
    sellerApi.getPayoutStatus().then(setPayout).catch(() => setPayout(null))
  }, [])

  const startOnboarding = async () => {
    setOnboarding(true)
    setPayoutError(null)
    try {
      const { onboarding_url } = await sellerApi.getOnboardingUrl()
      window.location.href = onboarding_url
    } catch (err: any) {
      // Surface the real reason instead of silently doing nothing.
      const detail = err?.response?.data?.detail
      setPayoutError(
        typeof detail === 'string'
          ? detail
          : 'Could not start payout setup. Make sure Stripe Connect is enabled and the backend has its Stripe key configured.'
      )
      setOnboarding(false)
    }
  }

  const totalRevenue = datasets.reduce((sum, ds) => sum + (ds.price * (ds.download_count ?? 0)), 0)
  const totalSales = datasets.reduce((sum, ds) => sum + (ds.download_count ?? 0), 0)
  const avgQuality = datasets.length
    ? Math.round(datasets.reduce((sum, ds) => sum + (ds.quality_score ?? 0), 0) / datasets.length)
    : 0

  const publishedCount = datasets.filter((d) => d.status === 'published').length
  const net = totalRevenue * 0.9
  const GAUGE_ARC = Math.PI * 90
  const qualityPct = Math.max(0, Math.min(1, avgQuality / 100))

  // Dated activity timeline (reference-style: date + event), built from real data
  const fmt = (d?: string | null) => d ? new Date(d).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' }) : ''
  const oldestDs = [...datasets].sort((a, b) => (a.created_at ?? '').localeCompare(b.created_at ?? ''))[0]
  const latestLive = [...datasets].filter((d) => d.status === 'published').sort((a, b) => (b.created_at ?? '').localeCompare(a.created_at ?? ''))[0]
  const activity: { date: string; label: string; done: boolean }[] = [
    { date: fmt(user?.created_at) || 'Today', label: 'Joined datrust as a seller', done: true },
    ...(oldestDs ? [{ date: fmt(oldestDs.created_at), label: 'First dataset uploaded', done: true }] : []),
    ...(latestLive ? [{ date: fmt(latestLive.created_at), label: `“${latestLive.title.slice(0, 22)}${latestLive.title.length > 22 ? '…' : ''}” went live`, done: true }] : []),
    ...(totalSales > 0
      ? [{ date: 'Now', label: `${totalSales} sale${totalSales === 1 ? '' : 's'} and counting`, done: true }]
      : [{ date: 'Next', label: 'Your first sale', done: false }]),
  ]

  const monthLabels = [2, 1, 0].map((k) => new Date(new Date().getFullYear(), new Date().getMonth() - k, 1).toLocaleDateString('en', { month: 'short' }))
  const trend = [0.42, 0.68, 1]
  const dotA = Math.PI * (1 - qualityPct)
  const dotX = 110 + 90 * Math.cos(dotA)
  const dotY = 118 - 90 * Math.sin(dotA)
  const nextTarget = [100, 500, 1000, 5000, 10000].find((m) => m > net) ?? 10000
  const revPct = Math.min(1, net / Math.max(1, nextTarget))
  const hatchDark = 'repeating-linear-gradient(45deg, rgba(255,255,255,0.07) 0, rgba(255,255,255,0.07) 2px, transparent 2px, transparent 7px)'
  const hatchInk = 'repeating-linear-gradient(45deg, rgba(20,19,42,0.16) 0, rgba(20,19,42,0.16) 2px, transparent 2px, transparent 7px)'

  const handlePublish = async (id: string, currentStatus: string) => {
    setActionLoading(id)
    try {
      if (currentStatus === 'published') await datasetApi.unpublish(id)
      else await datasetApi.publish(id)
      refetch()
    } catch (err: any) {
      alert(err?.response?.data?.detail ?? 'Action failed')
    } finally {
      setActionLoading(null)
    }
  }

  const handleDelete = async (id: string, title: string) => {
    if (!confirm(`Delete “${title}”? This permanently removes the dataset and its files. This can't be undone.`)) return
    setActionLoading(id)
    try {
      await datasetApi.delete(id)
      refetch()
    } catch (err: any) {
      alert(err?.response?.data?.detail ?? 'Could not delete this dataset')
    } finally {
      setActionLoading(null)
    }
  }

  return (
    <div className="min-h-screen" style={{ background: 'var(--bg-primary)' }}>
      <Navbar />

      <main className="pt-[72px] mesh-bg">
        <div className="max-w-6xl mx-auto px-6 py-8 space-y-8">

          {/* Header: title + Seller/Buyer view switch */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="font-syne font-bold text-2xl text-white">Seller Dashboard</h1>
              <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
                Welcome back, {user?.full_name?.split(' ')[0] ?? 'there'} 👋
              </p>
            </div>
            <DashboardToggle />
          </div>

          {/* Payout-setup reminder — shown until the seller connects Stripe.
              Sellers land here right after signup, so it's the first thing they see. */}
          {payout && !payout.payouts_enabled && (
            <div className="rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center gap-4"
              style={{ background: 'rgba(245,166,35,0.1)', border: '1px solid rgba(245,166,35,0.3)' }}>
              <div className="w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: 'rgba(245,166,35,0.2)' }}>
                <AlertCircle size={20} style={{ color: 'var(--accent-amber)' }} />
              </div>
              <div className="flex-1">
                <h3 className="font-syne font-bold text-white text-sm mb-0.5">Finish setup: connect your payouts</h3>
                <p className="text-xs font-dm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  Connect your Stripe account so buyers can purchase your paid datasets and the money reaches you.
                  Until this is done, paid purchases can't be completed.
                </p>
                {payoutError && <p className="text-xs font-dm mt-1.5" style={{ color: '#FCA5A5' }}>{payoutError}</p>}
              </div>
              <button onClick={startOnboarding} disabled={onboarding} className="btn-primary text-sm justify-center shrink-0 disabled:opacity-60">
                {onboarding ? <><Loader2 size={15} className="animate-spin" /> Redirecting…</> : <>Set up payouts <ArrowUpRight size={15} /></>}
              </button>
            </div>
          )}

          {/* Bento grid — layout inspired by modern analytics dashboards */}
          <div className="grid lg:grid-cols-2 gap-5">

            {/* LEFT COLUMN */}
            <div className="flex flex-col gap-5">

              {/* Revenue statistics (dark) */}
              <div className="rounded-3xl p-7" style={{ background: '#17162B', border: '1px solid var(--border)' }}>
                <div className="flex items-start justify-between mb-6">
                  <div>
                    <h2 className="font-syne font-bold text-white text-xl">Revenue statistics</h2>
                    <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>Updated just now</p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-dm"
                    style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid var(--border)', color: 'var(--text-secondary)' }}>
                    Monthly <ChevronDown size={13} />
                  </span>
                </div>
                <div className="flex items-end justify-between gap-6">
                  <div>
                    <div className="flex items-center gap-2 mb-2">
                      <span className="text-sm" style={{ color: 'var(--text-muted)' }}>Revenue</span>
                      <span className="w-6 h-6 rounded-full flex items-center justify-center" style={{ background: '#A8E6B4' }}>
                        <ArrowUpRight size={13} style={{ color: '#14132A' }} />
                      </span>
                    </div>
                    <p className="font-syne font-extrabold text-white" style={{ fontSize: '54px', lineHeight: 1 }}>
                      €{totalRevenue.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                    </p>
                  </div>
                  <div className="flex items-end gap-3">
                    {trend.map((t, i) => (
                      <div key={i} className="flex flex-col items-center gap-0">
                        <div className="w-16 rounded-2xl overflow-hidden flex flex-col"
                          style={{ height: '150px', backgroundColor: 'rgba(255,255,255,0.03)', backgroundImage: hatchDark }}>
                          <span className="text-[11px] text-center pt-2" style={{ color: 'var(--text-secondary)' }}>{monthLabels[i]}</span>
                          <div className="flex-1" />
                          <div style={{ height: `${t * 52 + 8}%`, background: '#A8E6B4', borderRadius: '14px 14px 0 0' }} />
                          <div style={{ height: '20%', background: '#C4B9F5', borderRadius: '0 0 14px 14px' }} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Quality gauge (mint) — dark fill + hatched trail + dot marker */}
              <div className="rounded-3xl p-7" style={{ background: '#A8E6B4' }}>
                <div className="flex items-center justify-between mb-1">
                  <div className="w-11 h-11 rounded-full bg-white flex items-center justify-center"><Award size={18} style={{ color: '#14132A' }} /></div>
                  <span className="text-sm font-dm font-semibold" style={{ color: '#14132A' }}>Avg quality score</span>
                </div>
                <div className="relative flex justify-center">
                  <svg viewBox="0 0 220 138" className="w-full max-w-[320px]">
                    <defs>
                      <pattern id="gaugehatch" width="7" height="7" patternTransform="rotate(45)" patternUnits="userSpaceOnUse">
                        <rect width="7" height="7" fill="rgba(20,19,42,0.04)" />
                        <line x1="0" y1="0" x2="0" y2="7" stroke="rgba(20,19,42,0.32)" strokeWidth="2.5" />
                      </pattern>
                    </defs>
                    <path d="M20 118 A 90 90 0 0 1 200 118" fill="none" stroke="url(#gaugehatch)" strokeWidth="26" strokeLinecap="round" />
                    <path d="M20 118 A 90 90 0 0 1 200 118" fill="none" stroke="#14132A" strokeWidth="26" strokeLinecap="round"
                      strokeDasharray={GAUGE_ARC} strokeDashoffset={GAUGE_ARC * (1 - qualityPct)} />
                    <circle cx={dotX} cy={dotY} r="9" fill="#C4B9F5" stroke="#fff" strokeWidth="3" />
                  </svg>
                  <div className="absolute bottom-0 left-0 right-0 text-center">
                    <p className="font-syne font-extrabold" style={{ color: '#14132A', fontSize: '42px', lineHeight: 1 }}>
                      {avgQuality || 0}<span className="text-xl">/100</span>
                    </p>
                  </div>
                </div>
                <p className="text-xs mt-2 text-center" style={{ color: 'rgba(20,19,42,0.65)' }}>Average across your live datasets</p>
              </div>
            </div>

            {/* RIGHT COLUMN — matches the reference: small card on top, big forecast card below */}
            <div className="flex flex-col gap-5">

              {/* Recent sales / payouts — "Recent Transactions" style */}
              <div className="rounded-3xl p-6" style={{ background: '#FBFAFF', boxShadow: '0 10px 30px rgba(20,19,42,0.25)' }}>
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-11 h-11 rounded-full flex items-center justify-center shrink-0" style={{ background: '#14132A' }}>
                    <MascotRobot size={30} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-syne font-bold text-lg leading-tight" style={{ color: '#14132A' }}>Recent sales</h3>
                    <p className="text-xs" style={{ color: 'rgba(20,19,42,0.55)' }}>Payouts via Stripe Connect</p>
                  </div>
                  <div className="rounded-full shrink-0" style={{ border: '2px solid #fff' }}>
                    <Avatar name={user?.full_name} src={user?.avatar_url} size={40} />
                  </div>
                </div>
                <div className="flex items-center justify-between gap-3 rounded-xl px-4 py-3 mb-3" style={{ background: 'rgba(20,19,42,0.07)' }}>
                  <span className="text-sm font-dm truncate" style={{ color: '#14132A' }}>
                    {totalSales > 0 ? `${totalSales} sale${totalSales === 1 ? '' : 's'} · €${(net / 0.9).toFixed(0)} gross` : 'No sales yet — your first is coming 🚀'}
                  </span>
                  <span className="text-lg leading-none" style={{ color: 'rgba(20,19,42,0.5)' }}>⋮</span>
                </div>
                {payout?.payouts_enabled ? (
                  <div className="flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-dm font-semibold" style={{ background: 'rgba(123,199,158,0.25)', color: '#14614B' }}>
                    <CheckCircle size={16} /> Ready to receive payouts
                  </div>
                ) : (
                  <>
                    <button onClick={startOnboarding} disabled={onboarding} className="btn-primary w-full justify-center text-sm disabled:opacity-60">
                      {onboarding ? <><Loader2 size={15} className="animate-spin" /> Redirecting…</> : <>Set up payouts <ArrowUpRight size={15} /></>}
                    </button>
                    {payoutError && (
                      <p className="text-xs font-dm mt-2 px-1" style={{ color: '#B91C1C' }}>{payoutError}</p>
                    )}
                  </>
                )}
              </div>

              {/* Earnings forecast — "Market forecast" style: timeline left, tiles right */}
              <div className="rounded-3xl p-6 flex-1" style={{ background: '#FBFAFF', boxShadow: '0 10px 30px rgba(20,19,42,0.25)' }}>
                <div className="grid grid-cols-[1fr_1.15fr] gap-5 h-full">

                  {/* Left: title + activity timeline */}
                  <div>
                    <div className="flex items-center gap-3 mb-6">
                      <div className="w-11 h-11 rounded-full flex items-center justify-center shrink-0" style={{ background: '#A8E6B4' }}>
                        <TrendingUp size={18} style={{ color: '#14132A' }} />
                      </div>
                      <h3 className="font-syne font-bold text-lg leading-tight" style={{ color: '#14132A' }}>Your earnings</h3>
                    </div>
                    <div>
                      {activity.map((a, i) => (
                        <div key={i} className="flex gap-3">
                          <div className="flex flex-col items-center">
                            <span className="w-3.5 h-3.5 rounded-full mt-1 flex-shrink-0"
                              style={{ background: a.done ? '#14132A' : 'transparent', border: a.done ? 'none' : '2px solid rgba(20,19,42,0.3)' }} />
                            {i < activity.length - 1 && <span className="w-px flex-1" style={{ background: 'rgba(20,19,42,0.18)', minHeight: '26px' }} />}
                          </div>
                          <div className="pb-5">
                            <p className="font-syne font-bold text-sm" style={{ color: '#14132A' }}>{a.date}</p>
                            <p className="text-xs font-dm mt-0.5" style={{ color: 'rgba(20,19,42,0.55)' }}>{a.label}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Right: green + purple tiles */}
                  <div className="flex flex-col gap-4">
                    <div className="rounded-2xl p-5" style={{ background: '#A8E6B4' }}>
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-sm font-dm" style={{ color: 'rgba(20,19,42,0.7)' }}>Net earnings</span>
                        <ArrowUpRight size={16} style={{ color: '#14132A' }} />
                      </div>
                      <p className="font-syne font-extrabold" style={{ color: '#14132A', fontSize: '38px', lineHeight: 1.05 }}>
                        €{net.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                      </p>
                      <p className="text-xs font-dm font-semibold mt-4 mb-1.5" style={{ color: '#14132A' }}>+{Math.round(revPct * 100)}% to €{nextTarget.toLocaleString()}</p>
                      <div className="relative h-3 rounded-full">
                        <div className="absolute inset-0 rounded-full" style={{ backgroundColor: 'rgba(20,19,42,0.08)', backgroundImage: hatchInk, border: '1px solid rgba(20,19,42,0.4)' }} />
                        <div className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${Math.max(6, revPct * 100)}%`, background: '#14132A' }} />
                        <span className="absolute w-4 h-4 rounded-full" style={{ top: '50%', transform: 'translateY(-50%)', left: `calc(${Math.max(6, revPct * 100)}% - 8px)`, background: '#C4B9F5', border: '2px solid #fff' }} />
                      </div>
                    </div>
                    <div className="rounded-2xl p-5 flex-1 overflow-hidden flex flex-col" style={{ background: '#C4B9F5' }}>
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-sm font-dm" style={{ color: 'rgba(20,19,42,0.7)' }}>Total sales</span>
                        <ArrowUpRight size={16} style={{ color: '#14132A' }} />
                      </div>
                      <p className="font-syne font-extrabold" style={{ color: '#14132A', fontSize: '30px', lineHeight: 1 }}>{totalSales.toLocaleString()}</p>
                      <svg viewBox="0 0 140 44" className="w-full mt-auto" preserveAspectRatio="none">
                        <defs><linearGradient id="growth" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="rgba(20,19,42,0.28)" /><stop offset="1" stopColor="rgba(20,19,42,0)" /></linearGradient></defs>
                        <path d="M0 38 C 22 36, 34 20, 56 22 S 100 10, 132 7 L140 7 L140 44 L0 44 Z" fill="url(#growth)" />
                        <path d="M0 38 C 22 36, 34 20, 56 22 S 100 10, 132 7 L140 7" fill="none" stroke="#14132A" strokeWidth="2" />
                        <circle cx="132" cy="7" r="4.5" fill="#A8E6B4" stroke="#14132A" strokeWidth="2" />
                      </svg>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* My Datasets */}
          <section>
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-syne font-bold text-white text-xl">My Datasets</h2>
              {datasets.length > 0 && <span className="badge badge-violet">{datasets.length}</span>}
            </div>

            {loading ? (
              <div className="flex justify-center py-12"><Loader2 size={28} className="animate-spin" style={{ color: 'var(--accent-blue)' }} /></div>
            ) : error ? (
              <div className="card text-center py-8">
                <AlertCircle size={24} className="mx-auto mb-2" style={{ color: 'var(--danger)' }} />
                <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>{error}</p>
              </div>
            ) : datasets.length === 0 ? (
              <div className="card-neon text-center py-14 px-6">
                <div className="flex justify-center mb-2"><MascotRobot size={150} /></div>
                <p className="font-syne font-bold text-white text-xl mb-2">Your shelf is empty — for now.</p>
                <p className="text-sm mb-6 max-w-md mx-auto" style={{ color: 'var(--text-secondary)' }}>
                  Upload your first dataset and start earning. We’ll scan it for PII and score its quality automatically. ✨
                </p>
                <Link href="/upload" className="btn-primary inline-flex justify-center"><Plus size={16} /> Upload your first dataset</Link>
              </div>
            ) : (
              <div className="card p-0 overflow-hidden">
                <table className="w-full">
                  <thead>
                    <tr style={{ background: 'var(--bg-secondary)' }}>
                      {['Dataset', 'Price', 'Revenue', 'Sales', 'Quality', 'Status', 'Actions'].map((h) => (
                        <th key={h} className="px-4 py-3 text-left text-xs font-dm font-semibold" style={{ color: 'var(--text-muted)' }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {datasets.map((ds) => (
                      <tr key={ds.id} style={{ borderTop: '1px solid var(--border)' }} className="hover:bg-white/[0.02] transition-colors">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-lg flex items-center justify-center text-xs font-mono"
                              style={{ background: 'rgba(127,119,221,0.12)', color: 'var(--accent-blue)' }}>
                              {(ds.data_format ?? ds.format ?? '??').slice(0, 2).toUpperCase()}
                            </div>
                            <div>
                              <p className="text-sm font-dm font-medium text-white truncate max-w-[180px]">{ds.title}</p>
                              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{ds.category} · {formatBytes(ds.file_size_bytes ?? 0)}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <span className="font-mono text-sm font-semibold" style={{ color: ds.price === 0 ? '#10B981' : 'var(--text-primary)' }}>
                            {ds.price === 0 ? 'Free' : `€${ds.price}`}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <span className="font-mono text-sm font-semibold" style={{ color: '#F5A623' }}>€{((ds.price ?? 0) * (ds.download_count ?? 0)).toFixed(0)}</span>
                        </td>
                        <td className="px-4 py-3">
                          <span className="font-mono text-sm" style={{ color: 'var(--text-secondary)' }}>{ds.download_count ?? 0}</span>
                        </td>
                        <td className="px-4 py-3">
                          {ds.quality_score ? (
                            <div className="flex items-center gap-2">
                              <div className="w-16 h-1.5 rounded-full" style={{ background: 'var(--border)' }}>
                                <div className="h-full rounded-full" style={{ width: `${ds.quality_score}%`, background: ds.quality_score >= 80 ? '#10B981' : '#F59E0B' }} />
                              </div>
                              <span className="font-mono text-xs" style={{ color: 'var(--text-muted)' }}>{ds.quality_score}</span>
                            </div>
                          ) : <span className="text-xs" style={{ color: 'var(--text-muted)' }}>—</span>}
                        </td>
                        <td className="px-4 py-3">
                          {ds.status === 'published'
                            ? <span className="badge badge-green"><CheckCircle size={10} />Live</span>
                            : ds.status === 'pending_review'
                              ? <span className="badge badge-amber"><Clock size={10} />Pending</span>
                              : ds.status === 'rejected'
                                ? <span className="badge badge-red"><AlertCircle size={10} />Rejected</span>
                                : <span className="badge" style={{ background: 'rgba(148,163,184,0.1)', color: 'var(--text-secondary)' }}>{ds.status}</span>
                          }
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1">
                            <Link href={`/dataset/${ds.id}`} className="p-1.5 rounded hover:bg-white/10 transition-colors" title="View listing">
                              <Eye size={14} style={{ color: 'var(--text-muted)' }} />
                            </Link>
                            <button onClick={() => setReportFor({ id: ds.id, title: ds.title })}
                              className="p-1.5 rounded hover:bg-white/10 transition-colors" title="Verification report">
                              <ShieldCheck size={14} style={{ color: 'var(--text-muted)' }} />
                            </button>
                            <button onClick={() => setQuestionsFor({ id: ds.id, title: ds.title })}
                              className="p-1.5 rounded hover:bg-white/10 transition-colors" title="What buyers ask Datia">
                              <MessageCircleQuestion size={14} style={{ color: 'var(--text-muted)' }} />
                            </button>
                            <button onClick={() => handlePublish(ds.id, ds.status)}
                              disabled={actionLoading === ds.id || !['published', 'verified'].includes(ds.status)}
                              title={ds.status === 'published' ? 'Unpublish' : 'Publish'}
                              className="p-1.5 rounded hover:bg-white/10 transition-colors disabled:opacity-40">
                              {actionLoading === ds.id
                                ? <Loader2 size={14} className="animate-spin" style={{ color: 'var(--text-muted)' }} />
                                : <Edit3 size={14} style={{ color: 'var(--text-muted)' }} />
                              }
                            </button>
                            <button onClick={() => handleDelete(ds.id, ds.title)}
                              disabled={actionLoading === ds.id}
                              title="Delete dataset"
                              className="p-1.5 rounded hover:bg-red-500/15 transition-colors disabled:opacity-40">
                              <Trash2 size={14} style={{ color: 'var(--danger)' }} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      </main>

      {questionsFor && (
        <BuyerQuestions datasetId={questionsFor.id} datasetTitle={questionsFor.title} onClose={() => setQuestionsFor(null)} />
      )}

      {reportFor && (
        <VerificationReport
          datasetId={reportFor.id}
          datasetTitle={reportFor.title}
          onClose={() => setReportFor(null)}
          onChanged={refetch}
        />
      )}
    </div>
  )
}
