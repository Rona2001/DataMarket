'use client'
import PremiumCard from '@/components/ui/PremiumCard'
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import {
  ShieldCheck, Star, Package, DollarSign, Calendar, Globe, Mail, Loader2,
  Camera, Trash2, Check, Building2, User as UserIcon, Settings2, LayoutGrid, ExternalLink,
  AlertTriangle,
} from 'lucide-react'
import Navbar from '@/components/layout/Navbar'
import { useMyDatasets } from '@/hooks/useApi'
import { useAuth } from '@/context/AuthContext'
import { authApi } from '@/lib/services'
import api from '@/lib/api'
import Avatar from '@/components/ui/Avatar'

export default function ProfilePage() {
  const { user, refreshUser, logout } = useAuth()
  const { datasets } = useMyDatasets()
  const [tab, setTab] = useState<'overview' | 'settings'>('overview')

  // Returning from Stripe Checkout, or following a "Go Premium" link: land on the plan panel.
  useEffect(() => {
    if (window.location.search.includes('premium=') || window.location.hash === '#premium') setTab('settings')
  }, [])

  // avatar upload
  const fileRef = useRef<HTMLInputElement>(null)
  const [avatarVersion, setAvatarVersion] = useState(0)
  const [avatarBusy, setAvatarBusy] = useState(false)
  const [avatarError, setAvatarError] = useState<string | null>(null)
  const [hasPhoto, setHasPhoto] = useState(false)

  // The avatar URL is derived by convention and may 404 — probe once so the
  // completion checklist and "Remove" button reflect reality.
  useEffect(() => {
    if (!user?.avatar_url) return
    const img = new Image()
    img.onload = () => setHasPhoto(true)
    img.onerror = () => setHasPhoto(false)
    img.src = `${user.avatar_url}?probe=${Date.now()}`
  }, [user?.avatar_url])

  // settings form
  const [form, setForm] = useState({
    full_name: user?.full_name ?? '',
    organization: user?.organization ?? '',
    bio: user?.bio ?? '',
    website: user?.website ?? '',
  })
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

  // delete account
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [deletePassword, setDeletePassword] = useState('')
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  const handleDeleteAccount = async () => {
    if (!deletePassword) { setDeleteError('Please enter your password to confirm.'); return }
    setDeleting(true)
    setDeleteError(null)
    try {
      await authApi.deleteAccount(deletePassword)
      logout()
    } catch (err: any) {
      setDeleteError(err?.response?.data?.detail ?? 'Could not delete the account — please try again.')
      setDeleting(false)
    }
  }

  const pickAvatar = () => fileRef.current?.click()

  const onAvatarFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setAvatarError(null)
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setAvatarError('Please choose a JPEG, PNG or WebP image.'); return
    }
    if (file.size > 2 * 1024 * 1024) {
      setAvatarError('Image must be smaller than 2 MB.'); return
    }
    setAvatarBusy(true)
    try {
      await authApi.uploadAvatar(file)
      setHasPhoto(true)
      setAvatarVersion(Date.now())
    } catch (err: any) {
      setAvatarError(err?.response?.data?.detail ?? 'Upload failed — please try again.')
    } finally {
      setAvatarBusy(false)
    }
  }

  const onRemoveAvatar = async () => {
    setAvatarBusy(true)
    setAvatarError(null)
    try {
      await authApi.removeAvatar()
      setHasPhoto(false)
      setAvatarVersion(Date.now())
    } catch {
      setAvatarError('Could not remove the photo — please try again.')
    } finally {
      setAvatarBusy(false)
    }
  }

  const handleSave = async () => {
    setSaving(true)
    setSaveError(null)
    try {
      await api.patch('/users/me', {
        full_name: form.full_name || undefined,
        organization: form.organization || null,
        bio: form.bio || null,
        website: form.website || null,
      })
      await refreshUser()
      setSaved(true)
      setTimeout(() => setSaved(false), 2500)
    } catch (err: any) {
      setSaveError(err?.response?.data?.detail ?? 'Failed to save changes')
    } finally {
      setSaving(false)
    }
  }

  const isSeller = user?.role === 'seller' || user?.role === 'both'
  const totalSales = datasets.reduce((s, d) => s + (d.purchase_count ?? 0), 0)
  const totalRevenue = datasets.reduce((s, d) => s + d.price * (d.purchase_count ?? 0), 0)
  const avgRating = (() => {
    const rated = datasets.filter((d) => d.average_rating)
    if (!rated.length) return '—'
    return (rated.reduce((s, d) => s + (d.average_rating ?? 0), 0) / rated.length).toFixed(1)
  })()

  // profile completion — a gentle nudge, not a nag
  const completion = [
    { label: 'Add a profile photo', done: hasPhoto, weight: 25 },
    { label: 'Write a short bio', done: !!user?.bio, weight: 25 },
    { label: 'Add your organization', done: !!user?.organization, weight: 25 },
    { label: 'Link your website', done: !!user?.website, weight: 25 },
  ]
  const pct = completion.reduce((s, c) => s + (c.done ? c.weight : 0), 0)

  return (
    <div className="min-h-screen" style={{ background: 'var(--bg-primary)' }}>
      <Navbar />

      <main className="pt-[72px]">
        {/* Slim brand cover */}
        <div className="relative h-36 md:h-44 overflow-hidden"
          style={{ background: 'linear-gradient(120deg, #241E3D 0%, #3E3690 55%, #5D52C9 100%)' }}>
          <div className="absolute inset-0 grid-overlay opacity-25" />
          <div className="absolute -bottom-16 right-[12%] w-72 h-72 rounded-full blur-3xl pointer-events-none" style={{ background: 'rgba(245,166,35,0.22)' }} />
          <div className="absolute -top-10 left-[20%] w-64 h-64 rounded-full blur-3xl pointer-events-none" style={{ background: 'rgba(127,119,221,0.35)' }} />
        </div>

        <div className="max-w-5xl mx-auto px-6 pb-16">
          {/* ── Identity ───────────────────────────────────── */}
          <div className="flex flex-col sm:flex-row sm:items-end gap-5 -mt-14 mb-6 relative">
            {/* Avatar + upload */}
            <div className="relative w-fit group">
              <div className="rounded-full p-1" style={{ background: 'var(--accent-gradient)', boxShadow: '0 12px 34px rgba(93,82,201,0.45)' }}>
                <div className="rounded-full p-1" style={{ background: 'var(--bg-primary)' }}>
                  <Avatar name={user?.full_name} src={hasPhoto ? user?.avatar_url : null} version={avatarVersion} size={112} />
                </div>
              </div>
              <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={onAvatarFile} />
              <button onClick={pickAvatar} disabled={avatarBusy} aria-label="Change profile photo"
                className="absolute bottom-1 right-1 w-9 h-9 rounded-full flex items-center justify-center transition-transform hover:scale-110"
                style={{ background: 'var(--accent-amber)', border: '3px solid var(--bg-primary)', color: '#1A1524' }}>
                {avatarBusy ? <Loader2 size={15} className="animate-spin" /> : <Camera size={15} />}
              </button>
            </div>

            <div className="sm:pb-3 flex-1">
              <div className="flex items-center gap-3 flex-wrap">
                <h1 className="font-syne font-extrabold text-3xl text-white">{user?.full_name}</h1>
                {user?.is_verified && <span className="badge badge-blue"><ShieldCheck size={11} /> Verified</span>}
                {user?.is_premium && <span className="badge badge-amber">⭐ Premium</span>}
                <span className="badge badge-violet capitalize">{user?.role}</span>
              </div>
              <div className="flex items-center gap-4 mt-2 flex-wrap text-sm" style={{ color: 'var(--text-secondary)' }}>
                <span className="flex items-center gap-1.5"><Mail size={13} />{user?.email}</span>
                {user?.organization && <span className="flex items-center gap-1.5"><Building2 size={13} />{user.organization}</span>}
                <span className="flex items-center gap-1.5"><Calendar size={13} />Joined {user?.created_at ? new Date(user.created_at).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' }) : '—'}</span>
              </div>
            </div>
          </div>

          {avatarError && (
            <p className="text-sm mb-4 font-dm" style={{ color: '#FCA5A5' }}>{avatarError}</p>
          )}

          {/* ── Tabs ───────────────────────────────────────── */}
          <div className="flex items-center gap-1 mb-8 p-1 rounded-xl w-fit" style={{ background: 'var(--bg-card)', border: '1px solid var(--border)' }}>
            {([
              { id: 'overview', label: 'Overview', icon: LayoutGrid },
              { id: 'settings', label: 'Edit profile', icon: Settings2 },
            ] as const).map((t) => (
              <button key={t.id} onClick={() => setTab(t.id)}
                className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-dm font-medium transition-all"
                style={{ background: tab === t.id ? 'var(--accent-blue)' : 'transparent', color: tab === t.id ? 'white' : 'var(--text-secondary)' }}>
                <t.icon size={14} /> {t.label}
              </button>
            ))}
          </div>

          {tab === 'overview' && (
            <div className="space-y-8">
              {/* Stats */}
              {isSeller && (
                <div className="grid grid-cols-2 xl:grid-cols-4 gap-5">
                  {[
                    { icon: DollarSign, label: 'Revenue', value: `€${totalRevenue.toFixed(0)}`, accent: '#F5A623' },
                    { icon: Package, label: 'Datasets', value: String(datasets.length), accent: '#7F77DD' },
                    { icon: Star, label: 'Avg rating', value: avgRating, accent: '#7BC79E' },
                    { icon: ShieldCheck, label: 'Total sales', value: String(totalSales), accent: '#9B7BFF' },
                  ].map(({ icon: Icon, label, value, accent }) => (
                    <div key={label} className="card group">
                      <div className="w-11 h-11 rounded-xl flex items-center justify-center mb-4 transition-transform group-hover:scale-110" style={{ background: `${accent}22` }}>
                        <Icon size={19} style={{ color: accent }} />
                      </div>
                      <p className="font-syne font-extrabold text-3xl text-white leading-none">{value}</p>
                      <p className="text-xs mt-1.5" style={{ color: 'var(--text-muted)' }}>{label}</p>
                    </div>
                  ))}
                </div>
              )}

              <div className="grid xl:grid-cols-3 gap-6 items-start">
                <div className="xl:col-span-2 space-y-6">
                  {/* About */}
                  <div className="card">
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="font-syne font-bold text-white">About</h3>
                      <button onClick={() => setTab('settings')} className="text-xs font-dm font-medium hover:underline" style={{ color: 'var(--accent-amber)' }}>Edit</button>
                    </div>
                    <p className="text-sm leading-relaxed" style={{ color: user?.bio ? 'var(--text-secondary)' : 'var(--text-muted)' }}>
                      {user?.bio || 'No bio yet — tell buyers who you are and where your data comes from. A good bio builds trust and sells datasets.'}
                    </p>
                  </div>

                  {/* Seller datasets shortcut */}
                  {isSeller && datasets.length > 0 && (
                    <div className="card">
                      <div className="flex items-center justify-between mb-4">
                        <h3 className="font-syne font-bold text-white">My datasets</h3>
                        <Link href="/dashboard/seller" className="text-xs font-dm font-medium hover:underline flex items-center gap-1" style={{ color: 'var(--accent-amber)' }}>
                          Manage <ExternalLink size={11} />
                        </Link>
                      </div>
                      <div className="space-y-2.5">
                        {datasets.slice(0, 4).map((d) => (
                          <Link key={d.id} href={`/dataset/${d.id}`}
                            className="flex items-center justify-between gap-3 p-3 rounded-xl transition-colors hover:bg-white/5"
                            style={{ background: 'var(--bg-primary)', border: '1px solid var(--border)' }}>
                            <span className="text-sm font-dm text-white truncate">{d.title}</span>
                            <span className="text-xs font-mono flex-shrink-0" style={{ color: 'var(--text-muted)' }}>
                              {d.purchase_count} sales · {d.is_free ? 'Free' : `€${d.price}`}
                            </span>
                          </Link>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <div className="space-y-4">
                  {/* Profile completion */}
                  {pct < 100 && (
                    <div className="card">
                      <div className="flex items-center justify-between mb-2">
                        <h3 className="font-syne font-bold text-white text-sm">Profile strength</h3>
                        <span className="font-mono text-sm font-semibold" style={{ color: 'var(--accent-amber)' }}>{pct}%</span>
                      </div>
                      <div className="h-1.5 rounded-full mb-4 overflow-hidden" style={{ background: 'var(--bg-primary)' }}>
                        <div className="h-full rounded-full transition-all duration-500" style={{ width: `${pct}%`, background: 'var(--accent-gradient)' }} />
                      </div>
                      <ul className="space-y-2">
                        {completion.map((c) => (
                          <li key={c.label} className="flex items-center gap-2 text-xs font-dm" style={{ color: c.done ? 'var(--text-muted)' : 'var(--text-secondary)' }}>
                            <span className="w-4 h-4 rounded-full flex items-center justify-center flex-shrink-0"
                              style={{ background: c.done ? 'rgba(123,199,158,0.18)' : 'var(--bg-primary)', border: c.done ? 'none' : '1px solid var(--border)' }}>
                              {c.done && <Check size={10} style={{ color: '#7BC79E' }} />}
                            </span>
                            <span className={c.done ? 'line-through' : ''}>{c.label}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Links */}
                  <div className="card">
                    <h3 className="font-syne font-bold text-white mb-3 text-sm">Links</h3>
                    {user?.website ? (
                      <a href={user.website} target="_blank" rel="noopener" className="flex items-center gap-2.5 text-sm font-dm break-all hover:underline" style={{ color: 'var(--accent-blue)' }}>
                        <Globe size={14} className="flex-shrink-0" />{user.website}
                      </a>
                    ) : (
                      <p className="text-sm" style={{ color: 'var(--text-muted)' }}>No links yet.</p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {tab === 'settings' && (
            <div className="max-w-2xl space-y-6">
              {/* Photo */}
              <div className="card">
                <h3 className="font-syne font-bold text-white mb-1">Profile photo</h3>
                <p className="text-xs font-dm mb-4" style={{ color: 'var(--text-muted)' }}>JPEG, PNG or WebP · up to 2 MB. Shown on your public seller profile and reviews.</p>
                <div className="flex items-center gap-4">
                  <Avatar name={user?.full_name} src={hasPhoto ? user?.avatar_url : null} version={avatarVersion} size={64} />
                  <button onClick={pickAvatar} disabled={avatarBusy} className="btn-secondary text-xs px-4 py-2.5 disabled:opacity-60">
                    {avatarBusy ? <Loader2 size={13} className="animate-spin" /> : <Camera size={13} />} Upload new
                  </button>
                  <button onClick={onRemoveAvatar} disabled={avatarBusy} className="btn-ghost text-xs px-3 py-2.5 disabled:opacity-60" style={{ color: 'var(--text-muted)' }}>
                    <Trash2 size={13} /> Remove
                  </button>
                </div>
              </div>

              {/* Details */}
              <div className="card space-y-4">
                <h3 className="font-syne font-bold text-white">Account details</h3>
                <div>
                  <label className="block text-xs font-dm font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>Full name</label>
                  <div className="relative">
                    <UserIcon size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-muted)' }} />
                    <input className="input pl-10" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-dm font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>Organization</label>
                  <div className="relative">
                    <Building2 size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-muted)' }} />
                    <input className="input pl-10" placeholder="Company, lab or university" value={form.organization} onChange={(e) => setForm({ ...form, organization: e.target.value })} />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-dm font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>Website</label>
                  <div className="relative">
                    <Globe size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-muted)' }} />
                    <input className="input pl-10" placeholder="https://…" value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-dm font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>Bio</label>
                  <textarea className="input resize-none w-full" rows={4} placeholder="Tell buyers about yourself and your data…"
                    value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} />
                </div>

                {saveError && <p className="text-sm font-dm" style={{ color: '#FCA5A5' }}>{saveError}</p>}

                <div className="flex items-center gap-3">
                  <button onClick={handleSave} disabled={saving} className="btn-primary px-6 disabled:opacity-60">
                    {saving ? <><Loader2 size={15} className="animate-spin" /> Saving…</> : saved ? <><Check size={15} /> Saved</> : 'Save changes'}
                  </button>
                  {saved && <span className="text-xs font-dm" style={{ color: '#7BC79E' }}>Your profile is up to date.</span>}
                </div>
              </div>

              <PremiumCard />

              {/* Read-only account info */}
              <div className="card">
                <h3 className="font-syne font-bold text-white mb-3">Account</h3>
                <div className="space-y-2 text-sm font-dm" style={{ color: 'var(--text-secondary)' }}>
                  <div className="flex justify-between"><span style={{ color: 'var(--text-muted)' }}>Email</span><span>{user?.email}</span></div>
                  <div className="flex justify-between"><span style={{ color: 'var(--text-muted)' }}>Role</span><span className="capitalize">{user?.role}</span></div>
                  <div className="flex justify-between"><span style={{ color: 'var(--text-muted)' }}>Member since</span><span>{user?.created_at ? new Date(user.created_at).toLocaleDateString('en-GB') : '—'}</span></div>
                </div>
              </div>

              {/* Danger zone */}
              <div className="card" style={{ border: '1px solid rgba(239,68,68,0.25)' }}>
                <h3 className="font-syne font-bold mb-1 flex items-center gap-2" style={{ color: '#FCA5A5' }}>
                  <AlertTriangle size={15} /> Danger zone
                </h3>
                <p className="text-xs font-dm mb-4" style={{ color: 'var(--text-muted)' }}>
                  Deleting your account deactivates it permanently and removes your datasets from the
                  marketplace. Buyers keep access to what they've already purchased.
                </p>
                {confirmingDelete ? (
                  <div className="space-y-3">
                    <input type="password" className="input" placeholder="Enter your password to confirm"
                      value={deletePassword} onChange={(e) => setDeletePassword(e.target.value)} />
                    {deleteError && <p className="text-xs font-dm" style={{ color: '#FCA5A5' }}>{deleteError}</p>}
                    <div className="flex items-center gap-3">
                      <button onClick={handleDeleteAccount} disabled={deleting}
                        className="px-4 py-2.5 rounded-xl text-sm font-dm font-semibold text-white transition-colors disabled:opacity-60"
                        style={{ background: '#DC2626' }}>
                        {deleting ? <span className="flex items-center gap-2"><Loader2 size={13} className="animate-spin" /> Deleting…</span> : 'Yes, delete my account'}
                      </button>
                      <button onClick={() => { setConfirmingDelete(false); setDeletePassword(''); setDeleteError(null) }}
                        disabled={deleting} className="text-sm font-dm hover:underline" style={{ color: 'var(--text-muted)' }}>
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <button onClick={() => setConfirmingDelete(true)}
                    className="px-4 py-2.5 rounded-xl text-sm font-dm font-semibold transition-colors"
                    style={{ background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.3)', color: '#FCA5A5' }}>
                    Delete account
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  )
}
