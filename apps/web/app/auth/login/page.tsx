'use client'
import { useState } from 'react'
import Link from 'next/link'
import { Eye, EyeOff, ArrowRight, Mail, Lock, AlertCircle } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import Wordmark from '@/components/ui/Wordmark'

export default function LoginPage() {
  const { login } = useAuth()
  const [show, setShow] = useState(false)
  const [form, setForm] = useState({ email: '', password: '' })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async () => {
    if (!form.email || !form.password) { setError('Please fill in all fields'); return }
    setLoading(true)
    setError(null)
    try {
      await login(form.email, form.password)
    } catch (err: any) {
      if (err?.response) {
        setError(err.response.data?.detail ?? 'Invalid email or password')
      } else {
        // No response = network error or timeout (e.g. backend cold start), not bad credentials
        setError('Could not reach the server — it may be waking up. Please try again in a moment.')
      }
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
          <Link href="/" className="inline-flex items-center">
            <Wordmark />
          </Link>
          <h2 className="font-syne font-bold text-2xl text-white mt-6 mb-1">Welcome back</h2>
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>Sign in to your account</p>
        </div>

        <div className="card-glass p-8">
          {error && (
            <div className="flex items-center gap-2 p-3 rounded-xl mb-4 text-sm font-dm"
              style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.2)', color: '#FCA5A5' }}>
              <AlertCircle size={15} className="flex-shrink-0" /> {error}
            </div>
          )}

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-dm font-medium text-white mb-2">Email</label>
              <div className="relative">
                <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-muted)' }} />
                <input type="email" className="input pl-10" placeholder="you@example.com"
                  value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })}
                  onKeyDown={(e) => e.key === 'Enter' && handleSubmit()} />
              </div>
            </div>
            <div>
              <div className="flex justify-between mb-2">
                <label className="text-sm font-dm font-medium text-white">Password</label>
                <Link href="/auth/forgot" className="text-xs hover:underline" style={{ color: 'var(--accent-blue)' }}>Forgot password?</Link>
              </div>
              <div className="relative">
                <Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-muted)' }} />
                <input type={show ? 'text' : 'password'} className="input pl-10 pr-10" placeholder="••••••••"
                  value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })}
                  onKeyDown={(e) => e.key === 'Enter' && handleSubmit()} />
                <button className="absolute right-3.5 top-1/2 -translate-y-1/2" onClick={() => setShow(!show)}>
                  {show ? <EyeOff size={16} style={{ color: 'var(--text-muted)' }} /> : <Eye size={16} style={{ color: 'var(--text-muted)' }} />}
                </button>
              </div>
            </div>

            <button onClick={handleSubmit} disabled={loading}
              className="btn-primary w-full justify-center py-3.5 mt-2 text-base disabled:opacity-60 disabled:cursor-not-allowed">
              {loading ? (
                <span className="flex items-center gap-2">
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Signing in...
                </span>
              ) : (
                <span className="flex items-center gap-2">Sign In <ArrowRight size={18} /></span>
              )}
            </button>
          </div>

          <div className="mt-6 pt-6 text-center" style={{ borderTop: '1px solid var(--border)' }}>
            <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
              Don't have an account?{' '}
              <Link href="/auth/register" style={{ color: 'var(--accent-blue)' }} className="font-medium hover:underline">Sign up free</Link>
            </p>
          </div>
        </div>
      </div>
    </main>
  )
}
