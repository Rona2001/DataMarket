'use client'
import { useState } from 'react'
import Link from 'next/link'
import { ArrowRight, Loader2, CheckCircle } from 'lucide-react'
import { billingApi, getApiError } from '@/lib/services'
import { useAuth } from '@/context/AuthContext'

/** Pricing page CTA: straight to Stripe Checkout when signed in, to sign-up otherwise. */
export default function GoPremiumButton() {
  const { user } = useAuth()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!user) {
    return <Link href="/auth/register" className="btn-primary w-full justify-center">Go Premium <ArrowRight size={15} /></Link>
  }
  if (user.is_premium) {
    return (
      <Link href="/profile#premium" className="btn-primary w-full justify-center">
        <CheckCircle size={15} /> You are Premium. Manage plan
      </Link>
    )
  }

  const start = async () => {
    setBusy(true); setError(null)
    try {
      window.location.href = await billingApi.checkout()
    } catch (err) {
      setError(getApiError(err))
      setBusy(false)
    }
  }

  return (
    <>
      <button onClick={start} disabled={busy} className="btn-primary w-full justify-center">
        {busy ? <Loader2 size={15} className="animate-spin" /> : <>Go Premium <ArrowRight size={15} /></>}
      </button>
      {error && <p className="text-xs font-dm mt-2 text-center" style={{ color: '#D33B2F' }}>{error}</p>}
    </>
  )
}
