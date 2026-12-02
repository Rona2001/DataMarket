'use client'
import { useState } from 'react'
import { Mail, MessageSquareText, Send, Loader2, CheckCircle2, AlertCircle, LifeBuoy, Database, Newspaper } from 'lucide-react'
import Navbar from '@/components/layout/Navbar'
import Footer from '@/components/layout/Footer'
import api from '@/lib/api'

const REASONS = [
  { icon: LifeBuoy, title: 'Support', body: 'A purchase, a verification, an account problem — we reply fast.' },
  { icon: Database, title: 'Selling data', body: 'Questions about listing, pricing or payouts before you upload.' },
  { icon: Newspaper, title: 'Press & partnerships', body: 'Writing about verified data, or want to work together?' },
]

export default function ContactPage() {
  const [form, setForm] = useState({ name: '', email: '', subject: '', message: '' })
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async () => {
    if (!form.name || !form.email || !form.subject || form.message.length < 10) {
      setError('Please fill in every field (message: at least 10 characters).')
      return
    }
    setSending(true)
    setError(null)
    try {
      await api.post('/contact', form)
      setSent(true)
    } catch (err: any) {
      if (err?.response?.status === 503) {
        setError('The form is napping — email us directly at rona.nasro@datrust.fr and we\'ll reply just as fast.')
      } else {
        setError(err?.response?.data?.detail?.[0]?.msg ?? err?.response?.data?.detail ?? 'Could not send your message — please try again.')
      }
    } finally {
      setSending(false)
    }
  }

  return (
    <main style={{ background: 'var(--bg-primary)' }}>
      <Navbar />

      {/* Hero */}
      <section className="relative mesh-bg grid-overlay overflow-hidden px-6 pt-36 pb-16 text-center">
        <div className="absolute top-1/3 left-1/2 -translate-x-1/2 w-96 h-96 rounded-full opacity-20 blur-3xl pointer-events-none"
          style={{ background: 'radial-gradient(circle, #5D52C9, transparent)' }} />
        <div className="max-w-2xl mx-auto relative">
          <p className="font-mono text-xs tracking-[0.22em] uppercase mb-4" style={{ color: 'var(--accent-amber)' }}>Contact</p>
          <h1 className="font-syne font-extrabold text-white tracking-tight" style={{ fontSize: 'clamp(36px, 5vw, 58px)', lineHeight: 1.08 }}>
            Talk to a human.
          </h1>
          <p className="text-lg mt-6 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
            No ticket numbers, no chatbots-pretending-to-be-people. Write to us and one of the
            two founders answers — usually within a day.
          </p>
        </div>
      </section>

      <section className="px-6 pb-24">
        <div className="max-w-5xl mx-auto grid lg:grid-cols-[1fr_1.3fr] gap-8 items-start">
          {/* Reasons + direct email */}
          <div className="space-y-4">
            {REASONS.map(({ icon: Icon, title, body }) => (
              <div key={title} className="card flex items-start gap-4">
                <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
                  style={{ background: 'rgba(127,119,221,0.14)' }}>
                  <Icon size={17} style={{ color: 'var(--accent-blue)' }} />
                </div>
                <div>
                  <h3 className="font-syne font-bold text-white text-sm mb-1">{title}</h3>
                  <p className="text-sm font-dm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>{body}</p>
                </div>
              </div>
            ))}
            <a href="mailto:rona.nasro@datrust.fr"
              className="card flex items-center gap-4 transition-colors hover:border-white/20 group">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 transition-transform group-hover:scale-110"
                style={{ background: 'rgba(245,166,35,0.15)' }}>
                <Mail size={17} style={{ color: 'var(--accent-amber)' }} />
              </div>
              <div>
                <h3 className="font-syne font-bold text-white text-sm mb-0.5">Prefer plain email?</h3>
                <p className="text-sm font-dm" style={{ color: 'var(--accent-amber)' }}>rona.nasro@datrust.fr</p>
              </div>
            </a>
          </div>

          {/* Form */}
          <div className="card p-7">
            {sent ? (
              <div className="text-center py-10">
                <div className="w-16 h-16 rounded-2xl mx-auto mb-5 flex items-center justify-center" style={{ background: 'rgba(123,199,158,0.15)' }}>
                  <CheckCircle2 size={30} style={{ color: '#7BC79E' }} />
                </div>
                <h3 className="font-syne font-bold text-white text-lg mb-2">Message sent</h3>
                <p className="text-sm font-dm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  Thanks {form.name.split(' ')[0]} — it's in our inbox. We usually reply within one business day.
                </p>
              </div>
            ) : (
              <>
                <h3 className="font-syne font-bold text-white mb-5 flex items-center gap-2">
                  <MessageSquareText size={17} style={{ color: 'var(--accent-amber)' }} /> Send us a message
                </h3>
                <div className="space-y-4">
                  <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-dm font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>Your name</label>
                      <input className="input" placeholder="Jane Doe" value={form.name}
                        onChange={(e) => setForm({ ...form, name: e.target.value })} />
                    </div>
                    <div>
                      <label className="block text-xs font-dm font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>Email</label>
                      <input type="email" className="input" placeholder="you@example.com" value={form.email}
                        onChange={(e) => setForm({ ...form, email: e.target.value })} />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-dm font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>Subject</label>
                    <input className="input" placeholder="What's it about?" value={form.subject}
                      onChange={(e) => setForm({ ...form, subject: e.target.value })} />
                  </div>
                  <div>
                    <label className="block text-xs font-dm font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>Message</label>
                    <textarea className="input resize-none w-full" rows={5} placeholder="Tell us everything…"
                      value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} />
                  </div>

                  {error && (
                    <div className="flex items-start gap-2 p-3 rounded-xl text-sm font-dm"
                      style={{ background: 'rgba(245,166,35,0.08)', border: '1px solid rgba(245,166,35,0.25)', color: '#FBD98A' }}>
                      <AlertCircle size={15} className="flex-shrink-0 mt-0.5" /> <span>{error}</span>
                    </div>
                  )}

                  <button onClick={handleSubmit} disabled={sending}
                    className="btn-primary w-full justify-center py-3.5 disabled:opacity-60 disabled:cursor-not-allowed">
                    {sending
                      ? <><Loader2 size={16} className="animate-spin" /> Sending…</>
                      : <><Send size={16} /> Send message</>}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </section>

      <Footer />
    </main>
  )
}
