'use client'
import { useState } from 'react'
import Link from 'next/link'
import { Mail, ArrowRight, ArrowLeft, MailCheck, AlertCircle, Loader2 } from 'lucide-react'
import { authApi } from '@/lib/services'
import Wordmark from '@/components/ui/Wordmark'

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async () => {
    if (!email) { setError('Please enter your email'); return }
    setLoading(true)
    setError(null)
    try {
      await authApi.forgotPassword(email)
      setSent(true)
    } catch {
      setError('Something went wrong — please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="min-h-screen mesh-bg grid-overlay flex items-center justify-center p-4" style={{ background: 'var(--bg-primary)' }}>
      <div className="absolute top-1/3 left-1/2 -translate-x-1/2 w-96 h-96 rounded-full opacity-20 blur-3xl pointer-events-none"
        style={{ background: 'radial-gradient(circle, #5D52C9, transparent)' }} />

      <div className="w-full max-w-md relative">
        <div className="text-center mb-8">
          <Link href="/" className="inline-flex items-center"><Wordmark /></Link>
          <h2 className="font-syne font-bold text-2xl text-white mt-6 mb-1">Reset your password</h2>
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
            We'll email you a link to choose a new one.
          </p>
        </div>

        <div className="card-glass p-8">
          {sent ? (
            <div className="text-center py-4">
              <div className="w-14 h-14 rounded-2xl mx-auto mb-4 flex items-center justify-center" style={{ background: 'rgba(123,199,158,0.15)' }}>
                <MailCheck size={26} style={{ color: '#7BC79E' }} />
              </div>
              <p className="font-syne font-bold text-white mb-2">Check your inbox</p>
              <p className="text-sm font-dm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                If an account exists for <span className="text-white">{email}</span>, a reset link is on its way. It's valid for 30 minutes.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {error && (
                <div className="flex items-center gap-2 p-3 rounded-xl text-sm font-dm"
                  style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.2)', color: '#FCA5A5' }}>
                  <AlertCircle size={15} className="flex-shrink-0" /> {error}
                </div>
              )}
              <div>
                <label className="block text-sm font-dm font-medium text-white mb-2">Email</label>
                <div className="relative">
                  <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-muted)' }} />
                  <input type="email" className="input pl-10" placeholder="you@example.com"
                    value={email} onChange={(e) => setEmail(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleSubmit()} />
                </div>
              </div>
              <button onClick={handleSubmit} disabled={loading}
                className="btn-primary w-full justify-center py-3.5 text-base disabled:opacity-60 disabled:cursor-not-allowed">
                {loading
                  ? <><Loader2 size={16} className="animate-spin" /> Sending…</>
                  : <>Send reset link <ArrowRight size={18} /></>}
              </button>
            </div>
          )}

          <div className="mt-6 pt-6 text-center" style={{ borderTop: '1px solid var(--border)' }}>
            <Link href="/auth/login" className="text-sm font-dm inline-flex items-center gap-1.5 hover:underline" style={{ color: 'var(--accent-blue)' }}>
              <ArrowLeft size={14} /> Back to sign in
            </Link>
          </div>
        </div>
      </div>
    </main>
  )
}
