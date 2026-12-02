'use client'
import { useEffect, useState } from 'react'
import { Sparkles, Loader2, CheckCircle, AlertCircle, CreditCard } from 'lucide-react'
import { billingApi, BillingStatus, getApiError } from '@/lib/services'
import { useAuth } from '@/context/AuthContext'

/**
 * Premium plan panel for the profile settings: subscribe, see the renewal date,
 * cancel (access stays until the end of the paid month) or undo a cancellation.
 * Also finishes the Stripe Checkout round trip (?premium=success&session_id=…).
 */
export default function PremiumCard() {
  const { refreshUser } = useAuth()
  const [status, setStatus] = useState<BillingStatus | null>(null)
  const [busy, setBusy] = useState<string | null>('load')
  const [error, setError] = useState<string | null>(null)
  const [justActivated, setJustActivated] = useState(false)

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const returning = params.get('premium') === 'success'
    const load = returning ? billingApi.sync(params.get('session_id')) : billingApi.status()
    load
      .then(async (s) => {
        setStatus(s)
        if (returning) {
          setJustActivated(s.is_premium)
          await refreshUser()
          window.history.replaceState(null, '', window.location.pathname)   // drop the one-time params
        }
      })
      .catch((err) => setError(getApiError(err)))
      .finally(() => setBusy(null))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const run = async (name: string, action: () => Promise<BillingStatus | void>) => {
    setBusy(name); setError(null)
    try {
      const next = await action()
      if (next) { setStatus(next); await refreshUser() }
    } catch (err) {
      setError(getApiError(err))
    } finally {
      setBusy(null)
    }
  }
  const go = (name: string, getUrl: () => Promise<string>) =>
    run(name, async () => { window.location.href = await getUrl() })

  const until = status?.current_period_end
    ? new Date(status.current_period_end).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
    : null
  const price = status?.price_eur ?? 10

  return (
    <div className="card" id="premium" style={{ border: '1px solid rgba(245,166,35,0.3)' }}>
      <h3 className="font-syne font-bold text-white mb-1 flex items-center gap-2">
        <Sparkles size={15} style={{ color: 'var(--accent-amber)' }} /> Premium
      </h3>

      {busy === 'load' ? (
        <p className="text-sm font-dm flex items-center gap-2 mt-2" style={{ color: 'var(--text-muted)' }}>
          <Loader2 size={14} className="animate-spin" /> Checking your plan…
        </p>
      ) : status?.is_premium ? (
        <>
          {justActivated && (
            <p className="text-sm font-dm flex items-center gap-2 mb-2" style={{ color: '#7BC79E' }}>
              <CheckCircle size={14} /> Welcome to Premium. Everything is unlocked.
            </p>
          )}
          <p className="text-sm font-dm mb-4" style={{ color: 'var(--text-secondary)' }}>
            {status.cancel_at_period_end
              ? `Your plan is cancelled. You keep Premium until ${until ?? 'the end of the paid month'}, then you will not be charged again.`
              : status.status === 'past_due'
                ? 'Your last payment failed. Update your card to keep Premium.'
                : `€${price} per month.${until ? ` Next payment on ${until}.` : ''}`}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {status.cancel_at_period_end ? (
              <button onClick={() => run('resume', billingApi.resume)} disabled={!!busy} className="btn-primary text-sm">
                {busy === 'resume' && <Loader2 size={14} className="animate-spin" />} Keep Premium
              </button>
            ) : status.status && (
              <button onClick={() => run('cancel', billingApi.cancel)} disabled={!!busy} className="btn-ghost text-sm">
                {busy === 'cancel' && <Loader2 size={14} className="animate-spin" />} Cancel subscription
              </button>
            )}
            {status.status && (
              <button onClick={() => go('portal', billingApi.portal)} disabled={!!busy} className="btn-ghost text-sm">
                {busy === 'portal' ? <Loader2 size={14} className="animate-spin" /> : <CreditCard size={14} />} Card and invoices
              </button>
            )}
          </div>
        </>
      ) : (
        <>
          <p className="text-sm font-dm mb-4" style={{ color: 'var(--text-secondary)' }}>
            Column level answers from Datia, more messages per hour, priority support and a Premium badge.
            €{price} per month, cancel anytime.
          </p>
          <button onClick={() => go('checkout', billingApi.checkout)} disabled={!!busy} className="btn-primary text-sm">
            {busy === 'checkout' ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />} Go Premium
          </button>
        </>
      )}

      {error && (
        <p className="text-xs font-dm mt-3 flex items-center gap-1.5" style={{ color: 'var(--danger)' }}>
          <AlertCircle size={12} /> {error}
        </p>
      )}
    </div>
  )
}
