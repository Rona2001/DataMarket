'use client'
import { useState } from 'react'
import { loadStripe } from '@stripe/stripe-js'
import { Elements, PaymentElement, useStripe, useElements } from '@stripe/react-stripe-js'
import { X, Lock, Loader2, ShieldCheck, AlertCircle } from 'lucide-react'

/**
 * Stripe checkout for paid datasets. The backend creates the PaymentIntent
 * (escrow via Stripe Connect); the webhook completes the purchase after
 * payment_intent.succeeded, so success here means "payment received".
 */

const publishableKey = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY
const stripePromise = publishableKey ? loadStripe(publishableKey) : null

function CheckoutForm({ amount, title, onSuccess, onClose }: {
  amount: number
  title: string
  onSuccess: () => void
  onClose: () => void
}) {
  const stripe = useStripe()
  const elements = useElements()
  const [paying, setPaying] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handlePay = async () => {
    if (!stripe || !elements) return
    setPaying(true)
    setError(null)
    const result = await stripe.confirmPayment({
      elements,
      confirmParams: { return_url: window.location.href },
      redirect: 'if_required',
    })
    if (result.error) {
      setError(result.error.message ?? 'Payment failed — please try again.')
      setPaying(false)
    } else {
      onSuccess()
    }
  }

  return (
    <div className="space-y-4">
      <PaymentElement options={{ layout: 'tabs' }} />
      {error && (
        <div className="flex items-center gap-2 p-3 rounded-xl text-sm font-dm"
          style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.2)', color: '#FCA5A5' }}>
          <AlertCircle size={15} className="flex-shrink-0" /> {error}
        </div>
      )}
      <button onClick={handlePay} disabled={paying || !stripe}
        className="btn-primary w-full justify-center py-3.5 text-base disabled:opacity-60 disabled:cursor-not-allowed">
        {paying
          ? <><Loader2 size={16} className="animate-spin" /> Processing…</>
          : <><Lock size={16} /> Pay €{amount.toFixed(2)}</>}
      </button>
      <button onClick={onClose} disabled={paying} className="w-full text-center text-sm font-dm hover:underline" style={{ color: 'var(--text-muted)' }}>
        Cancel
      </button>
      <p className="flex items-center justify-center gap-1.5 text-[11px] font-dm" style={{ color: 'var(--text-muted)' }}>
        <ShieldCheck size={12} /> Escrow-protected · funds released to the seller after delivery
      </p>
    </div>
  )
}

export default function CheckoutModal({ clientSecret, amount, title, onSuccess, onClose }: {
  clientSecret: string
  amount: number
  title: string
  onSuccess: () => void
  onClose: () => void
}) {
  if (!stripePromise) {
    return (
      <div className="fixed inset-0 z-[90] flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.6)' }}>
        <div className="card max-w-md w-full text-center">
          <AlertCircle size={28} className="mx-auto mb-3" style={{ color: '#F5A623' }} />
          <p className="text-white font-dm text-sm mb-4">
            Payments aren't configured yet — the platform is missing its Stripe publishable key
            (<code className="text-xs">NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY</code>).
          </p>
          <button onClick={onClose} className="btn-secondary w-full justify-center">Close</button>
        </div>
      </div>
    )
  }

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center p-4" onClick={onClose}
      style={{ background: 'rgba(0,0,0,0.65)', backdropFilter: 'blur(4px)' }}>
      <div className="card max-w-md w-full relative max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <button onClick={onClose} className="absolute top-4 right-4 p-1.5 rounded-lg hover:bg-white/10 z-10" aria-label="Close checkout">
          <X size={16} style={{ color: 'var(--text-muted)' }} />
        </button>
        <h3 className="font-syne font-bold text-white text-lg mb-1">Secure checkout</h3>
        <p className="text-sm font-dm mb-5 truncate pr-6" style={{ color: 'var(--text-secondary)' }}>{title}</p>
        <Elements stripe={stripePromise} options={{
          clientSecret,
          appearance: {
            theme: 'night',
            variables: {
              colorPrimary: '#F5A623',
              colorBackground: '#1C1828',
              colorText: '#FFFFFF',
              borderRadius: '12px',
              fontFamily: 'DM Sans, sans-serif',
            },
          },
        }}>
          <CheckoutForm amount={amount} title={title} onSuccess={onSuccess} onClose={onClose} />
        </Elements>
      </div>
    </div>
  )
}
