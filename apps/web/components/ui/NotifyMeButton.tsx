'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Bell, BellRing, Loader2 } from 'lucide-react'
import { alertApi, getApiError } from '@/lib/services'
import { useAuth } from '@/context/AuthContext'

interface Props {
  category: string
}

/** One-click 'Notify me' follow for a category (spec §11). */
export default function NotifyMeButton({ category }: Props) {
  const { user } = useAuth()
  const [followed, setFollowed] = useState<Set<string>>(new Set())
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!user) return
    alertApi.mine()
      .then((f) => setFollowed(new Set(f.map((x) => x.category))))
      .catch(() => {})
  }, [user])

  if (!category) return null

  if (!user) {
    return (
      <Link href="/auth/login" className="btn-secondary text-sm">
        <Bell size={15} /> Notify me
      </Link>
    )
  }

  const isFollowing = followed.has(category)

  const toggle = async () => {
    setBusy(true); setError(null)
    try {
      if (isFollowing) {
        await alertApi.unfollow(category)
        setFollowed((s) => { const n = new Set(s); n.delete(category); return n })
      } else {
        await alertApi.follow(category)
        setFollowed((s) => new Set(s).add(category))
      }
    } catch (err) {
      setError(getApiError(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <button onClick={toggle} disabled={busy}
      className={isFollowing ? 'btn-primary text-sm' : 'btn-secondary text-sm'}
      title={error ?? undefined}>
      {busy ? <Loader2 size={15} className="animate-spin" />
        : isFollowing ? <BellRing size={15} /> : <Bell size={15} />}
      {isFollowing ? `Alerts on for ${category}` : `Notify me about ${category}`}
    </button>
  )
}
