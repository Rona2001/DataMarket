'use client'
import { useState } from 'react'
import Link from 'next/link'
import { Lock, Eye, EyeOff, CheckCircle2, AlertCircle, Loader2, ArrowRight } from 'lucide-react'
import { authApi } from '@/lib/services'
import Wordmark from '@/components/ui/Wordmark'

export default function ResetPasswordPage({ params }: { params: { token: string } }) {
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [show, setShow] = useState(false)
  const [loading, setLoading] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async () => {
    if (password.length < 8) { setError('Password must be at least 8 characters'); return }
    if (password !== confirm) { setError('Passwords do not match'); return }
    setLoading(true)
    setError(null)
    try {
      await authApi.resetPassword(params.token, password)
      setDone(true)
    } catch (err: any) {
      setError(err?.response?.data?.detail ?? 'This reset link is invalid or has expired.')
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
          <h2 className="font-syne font-bold text-2xl text-white mt-6 mb-1">Choose a new password</h2>
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>Minimum 8 characters.</p>
        </div>

        <div className="card-glass p-8">
          {done ? (
            <div className="text-center py-4">
              <div className="w-14 h-14 rounded-2xl mx-auto mb-4 flex items-center justify-center" style={{ background: 'rgba(123,199,158,0.15)' }}>
                <CheckCircle2 size={26} style={{ color: '#7BC79E' }} />
              </div>
              <p className="font-syne font-bold text-white mb-2">Password updated</p>
              <p className="text-sm font-dm mb-6" style={{ color: 'var(--text-secondary)' }}>
                You can now sign in with your new password.
              </p>
              <Link href="/auth/login" className="btn-primary w-full justify-center py-3">
                Sign in <ArrowRight size={16} />
              </Link>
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
                <label className="block text-sm font-dm font-medium text-white mb-2">New password</label>
                <div className="relative">
                  <Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-muted)' }} />
                  <input type={show ? 'text' : 'password'} className="input pl-10 pr-10" placeholder="••••••••"
                    value={password} onChange={(e) => setPassword(e.target.value)} />
                  <button className="absolute right-3.5 top-1/2 -translate-y-1/2" onClick={() => setShow(!show)}>
                    {show ? <EyeOff size={16} style={{ color: 'var(--text-muted)' }} /> : <Eye size={16} style={{ color: 'var(--text-muted)' }} />}
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-sm font-dm font-medium text-white mb-2">Confirm password</label>
                <div className="relative">
                  <Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-muted)' }} />
                  <input type={show ? 'text' : 'password'} className="input pl-10" placeholder="••••••••"
                    value={confirm} onChange={(e) => setConfirm(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleSubmit()} />
                </div>
              </div>
              <button onClick={handleSubmit} disabled={loading}
                className="btn-primary w-full justify-center py-3.5 text-base disabled:opacity-60 disabled:cursor-not-allowed">
                {loading
                  ? <><Loader2 size={16} className="animate-spin" /> Updating…</>
                  : 'Update password'}
              </button>
            </div>
          )}
        </div>
      </div>
    </main>
  )
}
