'use client'
import Link from 'next/link'
import {
  Download, Crown, ArrowRight, ArrowUpRight, Package, Loader2,
  AlertCircle, Library, CheckCircle,
} from 'lucide-react'
import Navbar from '@/components/layout/Navbar'
import MascotRobot from '@/components/ui/MascotRobot'
import Avatar from '@/components/ui/Avatar'
import DashboardToggle from '@/components/ui/DashboardToggle'
import { useMyPurchases, useDownload } from '@/hooks/useApi'
import { useAuth } from '@/context/AuthContext'

export default function BuyerDashboardPage() {
  const { user } = useAuth()
  const { purchases, loading, error } = useMyPurchases()
  const { download, loading: downloading } = useDownload()

  // Hide abandoned/failed attempts; only count real purchases.
  const activePurchases = purchases.filter(p => p.status !== 'cancelled' && p.status !== 'refunded')
  const completed = purchases.filter(p => p.status === 'completed')
  const totalSpent = completed.reduce((sum, p) => sum + p.amount, 0)
  const delivered = completed.length

  // Dated activity timeline, built from real data
  const fmt = (d?: string | null) => d ? new Date(d).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' }) : ''
  const completedSorted = [...completed].sort((a, b) => (a.created_at ?? '').localeCompare(b.created_at ?? ''))
  const firstBuy = completedSorted[0]
  const lastBuy = completedSorted[completedSorted.length - 1]
  const activity: { date: string; label: string; done: boolean }[] = [
    { date: fmt(user?.created_at) || 'Today', label: 'Joined datrust', done: true },
    ...(firstBuy ? [{ date: fmt(firstBuy.created_at), label: 'First dataset acquired', done: true }] : []),
    ...(lastBuy && lastBuy !== firstBuy
      ? [{ date: fmt(lastBuy.created_at), label: `“${(lastBuy.dataset?.title ?? 'Dataset').slice(0, 22)}${(lastBuy.dataset?.title?.length ?? 0) > 22 ? '…' : ''}” added to library`, done: true }]
      : []),
    ...(delivered > 0
      ? [{ date: 'Now', label: `${delivered} dataset${delivered === 1 ? '' : 's'} in your library`, done: true }]
      : [{ date: 'Next', label: 'Your first dataset', done: false }]),
  ]

  const monthLabels = [2, 1, 0].map((k) => new Date(new Date().getFullYear(), new Date().getMonth() - k, 1).toLocaleDateString('en', { month: 'short' }))
  const trend = [0.42, 0.68, 1]
  const hatchDark = 'repeating-linear-gradient(45deg, rgba(255,255,255,0.07) 0, rgba(255,255,255,0.07) 2px, transparent 2px, transparent 7px)'

  return (
    <div className="min-h-screen" style={{ background: 'var(--bg-primary)' }}>
      <Navbar />

      <main className="pt-[72px] mesh-bg">
        <div className="max-w-6xl mx-auto px-6 py-8 space-y-8">

          {/* Header: title + Seller/Buyer view switch */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="font-syne font-bold text-2xl text-white">Buyer Dashboard</h1>
              <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
                Welcome back, {user?.full_name?.split(' ')[0] ?? 'there'} 👋
              </p>
            </div>
            <div className="flex items-center gap-3">
              <DashboardToggle />
              <Link href="/browse" className="btn-primary text-sm py-2.5 whitespace-nowrap">Browse <ArrowRight size={16} /></Link>
            </div>
          </div>

          {/* Overview hero (dark, full-width) — spend + library at a glance.
              Deliberately a wide horizontal band, distinct from the seller's tall left column. */}
          <div className="rounded-3xl p-7" style={{ background: '#17162B', border: '1px solid var(--border)' }}>
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-8">
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-sm" style={{ color: 'var(--text-muted)' }}>Total spent</span>
                  <span className="w-6 h-6 rounded-full flex items-center justify-center" style={{ background: '#A8E6B4' }}>
                    <ArrowUpRight size={13} style={{ color: '#14132A' }} />
                  </span>
                </div>
                <p className="font-syne font-extrabold text-white" style={{ fontSize: '56px', lineHeight: 1 }}>
                  €{totalSpent.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                </p>
                <div className="flex items-center gap-6 mt-5">
                  <div>
                    <p className="font-syne font-bold text-white text-2xl">{activePurchases.length}</p>
                    <p className="text-xs font-dm" style={{ color: 'var(--text-muted)' }}>datasets owned</p>
                  </div>
                  <div className="w-px h-9" style={{ background: 'var(--border)' }} />
                  <div>
                    <p className="font-syne font-bold text-white text-2xl">{delivered}</p>
                    <p className="text-xs font-dm" style={{ color: 'var(--text-muted)' }}>delivered</p>
                  </div>
                  <div className="w-px h-9" style={{ background: 'var(--border)' }} />
                  <div>
                    <p className="font-syne font-bold text-2xl" style={{ color: user?.is_premium ? '#A8E6B4' : '#C4B9F5' }}>
                      {user?.is_premium ? 'Premium' : 'Free'}
                    </p>
                    <p className="text-xs font-dm" style={{ color: 'var(--text-muted)' }}>membership</p>
                  </div>
                </div>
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

          {/* Lower bento — timeline on the LEFT, library + membership stacked RIGHT.
              Mirror-image of the seller's arrangement so the two never look alike. */}
          <div className="grid lg:grid-cols-2 gap-5 items-stretch">

            {/* Your collection — light card with activity timeline */}
            <div className="rounded-3xl p-6" style={{ background: '#FBFAFF', boxShadow: '0 10px 30px rgba(20,19,42,0.25)' }}>
              <div className="flex items-center gap-3 mb-6">
                <div className="w-11 h-11 rounded-full flex items-center justify-center shrink-0" style={{ background: '#14132A' }}>
                  <MascotRobot size={30} />
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="font-syne font-bold text-lg leading-tight" style={{ color: '#14132A' }}>Your collection</h3>
                  <p className="text-xs" style={{ color: 'rgba(20,19,42,0.55)' }}>How your library has grown</p>
                </div>
                <div className="rounded-full shrink-0" style={{ border: '2px solid #fff' }}>
                  <Avatar name={user?.full_name} src={user?.avatar_url} size={40} />
                </div>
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

            {/* Right column: mint library tile + membership tile */}
            <div className="flex flex-col gap-5">

              {/* Your library (mint) */}
              <div className="rounded-3xl p-7 flex-1" style={{ background: '#A8E6B4' }}>
                <div className="flex items-center justify-between mb-4">
                  <div className="w-11 h-11 rounded-full bg-white flex items-center justify-center"><Library size={18} style={{ color: '#14132A' }} /></div>
                  <span className="text-sm font-dm font-semibold" style={{ color: '#14132A' }}>Your library</span>
                </div>
                <p className="font-syne font-extrabold" style={{ color: '#14132A', fontSize: '48px', lineHeight: 1 }}>
                  {activePurchases.length}
                </p>
                <p className="text-sm font-dm mt-2 mb-3" style={{ color: 'rgba(20,19,42,0.7)' }}>
                  datasets · {delivered} ready to download
                </p>
                <svg viewBox="0 0 140 40" className="w-full mt-auto" preserveAspectRatio="none">
                  <defs><linearGradient id="buyergrowth" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="rgba(20,19,42,0.28)" /><stop offset="1" stopColor="rgba(20,19,42,0)" /></linearGradient></defs>
                  <path d="M0 34 C 22 32, 34 18, 56 20 S 100 8, 132 6 L140 6 L140 40 L0 40 Z" fill="url(#buyergrowth)" />
                  <path d="M0 34 C 22 32, 34 18, 56 20 S 100 8, 132 6 L140 6" fill="none" stroke="#14132A" strokeWidth="2" />
                  <circle cx="132" cy="6" r="4.5" fill="#fff" stroke="#14132A" strokeWidth="2" />
                </svg>
              </div>

              {/* Membership (light) */}
              <div className="rounded-3xl p-6" style={{ background: '#FBFAFF', boxShadow: '0 10px 30px rgba(20,19,42,0.25)' }}>
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-10 h-10 rounded-full flex items-center justify-center shrink-0" style={{ background: user?.is_premium ? '#A8E6B4' : '#C4B9F5' }}>
                    <Crown size={16} style={{ color: '#14132A' }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-syne font-bold text-base leading-tight" style={{ color: '#14132A' }}>Membership</h3>
                    <p className="text-xs" style={{ color: 'rgba(20,19,42,0.55)' }}>{user?.is_premium ? 'Premium buyer' : 'Free plan'}</p>
                  </div>
                </div>
                {user?.is_premium ? (
                  <div className="flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-dm font-semibold" style={{ background: 'rgba(123,199,158,0.25)', color: '#14614B' }}>
                    <CheckCircle size={15} /> All premium features unlocked
                  </div>
                ) : (
                  <Link href="/profile#premium" className="btn-primary w-full justify-center text-sm">
                    Go Premium <ArrowUpRight size={15} />
                  </Link>
                )}
              </div>
            </div>
          </div>

          {/* My Purchases */}
          <section>
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-syne font-bold text-white text-xl">My Purchases</h2>
              {activePurchases.length > 0 && <span className="badge badge-violet">{activePurchases.length}</span>}
            </div>

            {loading ? (
              <div className="flex justify-center py-12"><Loader2 size={28} className="animate-spin" style={{ color: 'var(--accent-blue)' }} /></div>
            ) : error ? (
              <div className="card text-center py-8">
                <AlertCircle size={24} className="mx-auto mb-2" style={{ color: 'var(--danger)' }} />
                <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>{error}</p>
              </div>
            ) : activePurchases.length === 0 ? (
              <div className="card-neon text-center py-14 px-6">
                <div className="flex justify-center mb-2"><MascotRobot size={150} /></div>
                <p className="font-syne font-bold text-white text-xl mb-2">Your library is empty — for now.</p>
                <p className="text-sm mb-6 max-w-md mx-auto" style={{ color: 'var(--text-secondary)' }}>
                  Browse the marketplace to find your first dataset. Every one is quality-scored and PII-screened before it’s listed. ✨
                </p>
                <Link href="/browse" className="btn-primary inline-flex justify-center">Browse Datasets <ArrowRight size={16} /></Link>
              </div>
            ) : (
              <div className="card p-0 overflow-hidden">
                <table className="w-full">
                  <thead>
                    <tr style={{ background: 'var(--bg-secondary)' }}>
                      {['Dataset', 'Date', 'Amount', 'Status', 'Action'].map((h) => (
                        <th key={h} className="px-5 py-3 text-left text-xs font-dm font-semibold" style={{ color: 'var(--text-muted)' }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {activePurchases.map((p) => (
                      <tr key={p.id} style={{ borderTop: '1px solid var(--border)' }} className="hover:bg-white/[0.02] transition-colors">
                        <td className="px-5 py-3">
                          <Link href={`/dataset/${p.dataset_id}`} className="flex items-center gap-3 group">
                            <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: 'rgba(127,119,221,0.12)' }}>
                              <Package size={14} style={{ color: 'var(--accent-blue)' }} />
                            </div>
                            <div>
                              <p className="text-sm font-dm font-medium text-white max-w-[200px] truncate group-hover:underline">
                                {p.dataset?.title ?? `Dataset #${p.dataset_id.slice(0, 8)}`}
                              </p>
                              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{p.dataset?.category ?? 'View dataset →'}</p>
                            </div>
                          </Link>
                        </td>
                        <td className="px-5 py-3 text-sm font-mono" style={{ color: 'var(--text-muted)' }}>
                          {new Date(p.created_at).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}
                        </td>
                        <td className="px-5 py-3">
                          <span className="font-mono font-semibold text-sm" style={{ color: p.amount === 0 ? '#10B981' : 'var(--text-primary)' }}>
                            {p.amount === 0 ? 'Free' : `€${p.amount}`}
                          </span>
                        </td>
                        <td className="px-5 py-3">
                          <span className={`badge ${p.status === 'completed' ? 'badge-green' : p.status === 'pending' ? 'badge-amber' : 'badge-red'}`}>
                            {p.status}
                          </span>
                        </td>
                        <td className="px-5 py-3">
                          {p.status === 'completed' ? (
                            <button onClick={() => download(p.id)} disabled={downloading}
                              className="btn-secondary text-xs py-1.5 px-3 disabled:opacity-60">
                              {downloading ? <Loader2 size={12} className="animate-spin" /> : <Download size={12} />}
                              Download
                            </button>
                          ) : (
                            <span className="text-xs" style={{ color: 'var(--text-muted)' }}>Processing...</span>
                          )}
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
    </div>
  )
}
