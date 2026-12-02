'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { Loader2, Check, AlertCircle } from 'lucide-react'
import Navbar from '@/components/layout/Navbar'
import { alertApi, getApiError } from '@/lib/services'

export default function UnsubscribePage() {
  const params = useParams()
  const token = String(params.token)
  const [state, setState] = useState<'loading' | 'done' | 'error'>('loading')
  const [category, setCategory] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    if (!token) return
    alertApi.unsubscribe(token)
      .then((r) => { setCategory(r.category); setState('done') })
      .catch((err) => { setError(getApiError(err)); setState('error') })
  }, [token])

  return (
    <div className="min-h-screen" style={{ background: 'var(--bg-primary)' }}>
      <Navbar />
      <main className="max-w-lg mx-auto px-6 pt-40 text-center">
        {state === 'loading' ? (
          <Loader2 size={28} className="animate-spin mx-auto" style={{ color: 'var(--accent-blue)' }} />
        ) : state === 'done' ? (
          <>
            <div className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-5"
              style={{ background: 'rgba(16,185,129,0.15)', border: '2px solid #10B981' }}>
              <Check size={30} style={{ color: '#10B981' }} />
            </div>
            <h1 className="font-syne font-bold text-2xl text-white mb-2">Unsubscribed</h1>
            <p className="text-sm mb-6" style={{ color: 'var(--text-secondary)' }}>
              You'll no longer receive alerts for <strong>{category}</strong>. You can re-enable them anytime.
            </p>
            <Link href="/alerts" className="btn-secondary inline-flex justify-center">Manage alerts</Link>
          </>
        ) : (
          <>
            <AlertCircle size={26} className="mx-auto mb-3" style={{ color: 'var(--danger)' }} />
            <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>{error}</p>
          </>
        )}
      </main>
    </div>
  )
}
