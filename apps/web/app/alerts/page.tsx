'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Bell, BellRing, X, Loader2, Plus } from 'lucide-react'
import Navbar from '@/components/layout/Navbar'
import { alertApi, CategoryFollow, getApiError } from '@/lib/services'
import { useAuth } from '@/context/AuthContext'
import { CATEGORIES } from '@/lib/requestTaxonomy'

export default function AlertsPage() {
  const { user, loading: authLoading } = useAuth()
  const [follows, setFollows] = useState<CategoryFollow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)

  const load = () => {
    setLoading(true)
    alertApi.mine()
      .then(setFollows)
      .catch((err) => setError(getApiError(err)))
      .finally(() => setLoading(false))
  }
  useEffect(() => { if (user) load() }, [user])

  const followedSet = new Set(follows.map((f) => f.category))

  const add = async (category: string) => {
    setBusy(category)
    try { const f = await alertApi.follow(category); setFollows((s) => [f, ...s]) }
    catch (err) { setError(getApiError(err)) }
    finally { setBusy(null) }
  }
  const remove = async (category: string) => {
    setBusy(category)
    try { await alertApi.unfollow(category); setFollows((s) => s.filter((f) => f.category !== category)) }
    catch (err) { setError(getApiError(err)) }
    finally { setBusy(null) }
  }

  if (!authLoading && !user) {
    return (
      <div className="min-h-screen" style={{ background: 'var(--bg-primary)' }}>
        <Navbar />
        <main className="max-w-lg mx-auto px-6 pt-40 text-center">
          <Bell size={26} className="mx-auto mb-3" style={{ color: 'var(--accent-blue)' }} />
          <h1 className="font-syne font-bold text-2xl text-white mb-2">Category alerts</h1>
          <p className="text-sm mb-6" style={{ color: 'var(--text-secondary)' }}>Sign in to get emailed when new matching datasets are published.</p>
          <Link href="/auth/login" className="btn-primary inline-flex justify-center px-6 py-3">Sign in</Link>
        </main>
      </div>
    )
  }

  return (
    <div className="min-h-screen" style={{ background: 'var(--bg-primary)' }}>
      <Navbar />
      <main className="max-w-2xl mx-auto px-6 pt-28 pb-20">
        <span className="badge badge-blue mb-3"><BellRing size={12} /> Notify me</span>
        <h1 className="font-syne font-bold text-3xl text-white mb-2">Category alerts</h1>
        <p className="text-sm mb-8" style={{ color: 'var(--text-secondary)' }}>
          Get one email when a new verified dataset is published in a category you follow. Max one email per day.
        </p>

        {error && (
          <div className="flex items-center gap-2 p-3 rounded-xl text-sm font-dm mb-5"
            style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.2)', color: '#FCA5A5' }}>{error}</div>
        )}

        {loading ? (
          <div className="flex justify-center py-12"><Loader2 size={26} className="animate-spin" style={{ color: 'var(--accent-blue)' }} /></div>
        ) : (
          <>
            {follows.length > 0 && (
              <div className="card mb-6">
                <h3 className="font-syne font-semibold text-white text-sm mb-3">Following</h3>
                <div className="flex flex-wrap gap-2">
                  {follows.map((f) => (
                    <button key={f.id} onClick={() => remove(f.category)} disabled={busy === f.category}
                      className="badge badge-green flex items-center gap-1.5 disabled:opacity-50">
                      <BellRing size={11} /> {f.category}
                      {busy === f.category ? <Loader2 size={10} className="animate-spin" /> : <X size={11} />}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="card">
              <h3 className="font-syne font-semibold text-white text-sm mb-3">Add a category</h3>
              <div className="flex flex-wrap gap-2">
                {CATEGORIES.filter((c) => c !== 'Other' && !followedSet.has(c)).map((c) => (
                  <button key={c} onClick={() => add(c)} disabled={busy === c}
                    className="badge flex items-center gap-1.5 disabled:opacity-50"
                    style={{ background: 'var(--bg-secondary)', color: 'var(--text-secondary)', border: '1px solid var(--border)' }}>
                    {busy === c ? <Loader2 size={10} className="animate-spin" /> : <Plus size={11} />} {c}
                  </button>
                ))}
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  )
}
