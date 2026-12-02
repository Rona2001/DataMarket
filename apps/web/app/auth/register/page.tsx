'use client'
import { useState } from 'react'
import Link from 'next/link'
import { ArrowRight, Mail, Lock, User, ShieldCheck, Eye, EyeOff, AlertCircle } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import Wordmark from '@/components/ui/Wordmark'

export default function RegisterPage() {
  const { register } = useAuth()
  const [role, setRole] = useState<'buyer' | 'seller' | 'both'>('buyer')
  const [show, setShow] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [form, setForm] = useState({ name: '', email: '', password: '' })

  const handleSubmit = async () => {
    if (!form.name || !form.email || !form.password) { setError('Please fill in all fields'); return }
    if (form.password.length < 8) { setError('Password must be at least 8 characters'); return }
    setLoading(true)
    setError(null)
    try {
      await register({ email: form.email, password: form.password, full_name: form.name, role })
    } catch (err: any) {
      setError(err?.response?.data?.detail ?? 'Registration failed. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="min-h-screen mesh-bg grid-overlay flex items-center justify-center p-4" style={{ background: 'var(--bg-primary)' }}>
      <div className="absolute top-1/3 left-1/2 -translate-x-1/2 w-96 h-96 rounded-full opacity-15 blur-3xl pointer-events-none"
        style={{ background: 'radial-gradient(circle, #5D52C9, transparent)' }} />

      <div className="w-full max-w-md relative">
        <div className="text-center mb-8">
          <Link href="/" className="inline-flex items-center">
            <Wordmark />
          </Link>
          <h2 className="font-syne font-bold text-2xl text-white mt-6 mb-1">Create your account</h2>
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>Free to join. No credit card required.</p>
        </div>

        <div className="card-glass p-8">
          {error && (
            <div className="flex items-center gap-2 p-3 rounded-xl mb-4 text-sm font-dm"
              style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.2)', color: '#FCA5A5' }}>
              <AlertCircle size={15} className="flex-shrink-0" /> {error}
            </div>
          )}

          <div className="mb-5">
            <label className="block text-sm font-dm font-medium text-white mb-3">I want to...</label>
            <div className="grid grid-cols-3 gap-2">
              {([
                { key: 'buyer', label: 'Buy Data', icon: '🛒' },
                { key: 'seller', label: 'Sell Data', icon: '📦' },
                { key: 'both', label: 'Both', icon: '⚡' },
              ] as const).map(({ key, label, icon }) => (
                <button key={key} onClick={() => setRole(key)}
                  className="p-3 rounded-xl text-sm font-dm font-medium transition-all text-center"
                  style={{
                    background: role === key ? 'rgba(79,110,247,0.2)' : 'var(--bg-primary)',
                    border: `1px solid ${role === key ? 'var(--accent-blue)' : 'var(--border)'}`,
                    color: role === key ? 'var(--text-primary)' : 'var(--text-secondary)',
                  }}>
                  <div className="text-lg mb-1">{icon}</div>{label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-dm font-medium text-white mb-2">Full Name</label>
              <div className="relative">
                <User size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-muted)' }} />
                <input className="input pl-10" placeholder="Jane Doe"
                  value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </div>
            </div>
            <div>
              <label className="block text-sm font-dm font-medium text-white mb-2">Email</label>
              <div className="relative">
                <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-muted)' }} />
                <input type="email" className="input pl-10" placeholder="you@example.com"
                  value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
              </div>
            </div>
            <div>
              <label className="block text-sm font-dm font-medium text-white mb-2">Password</label>
              <div className="relative">
                <Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-muted)' }} />
                <input type={show ? 'text' : 'password'} className="input pl-10 pr-10" placeholder="Min 8 characters"
                  value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
                <button className="absolute right-3.5 top-1/2 -translate-y-1/2" onClick={() => setShow(!show)}>
                  {show ? <EyeOff size={16} style={{ color: 'var(--text-muted)' }} /> : <Eye size={16} style={{ color: 'var(--text-muted)' }} />}
                </button>
              </div>
            </div>

            <div className="flex items-start gap-2.5 text-xs font-dm" style={{ color: 'var(--text-secondary)' }}>
              <ShieldCheck size={13} style={{ color: '#10B981', flexShrink: 0, marginTop: 1 }} />
              By creating an account, you agree to our Terms of Service and Privacy Policy. GDPR-compliant.
            </div>

            <button onClick={handleSubmit} disabled={loading}
              className="btn-primary w-full justify-center py-3.5 text-base disabled:opacity-60 disabled:cursor-not-allowed">
              {loading ? (
                <span className="flex items-center gap-2">
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Creating account...
                </span>
              ) : (
                <span className="flex items-center gap-2">Create Account <ArrowRight size={18} /></span>
              )}
            </button>
          </div>

          <div className="mt-6 pt-6 text-center" style={{ borderTop: '1px solid var(--border)' }}>
            <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
              Already have an account?{' '}
              <Link href="/auth/login" style={{ color: 'var(--accent-blue)' }} className="font-medium hover:underline">Sign in</Link>
            </p>
          </div>
        </div>
      </div>
    </main>
  )
}
