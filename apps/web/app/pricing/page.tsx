'use client'
import GoPremiumButton from '@/components/ui/GoPremiumButton'
import { useState } from 'react'
import Link from 'next/link'
import { Check, Bot, Bell, ShieldCheck, Lock, Globe, Trash2, ArrowRight, ArrowUpRight, ShoppingCart, Database, Sparkles } from 'lucide-react'
import Navbar from '@/components/layout/Navbar'
import Footer from '@/components/layout/Footer'
import Wordmark from '@/components/ui/Wordmark'

const hatchInk = 'repeating-linear-gradient(45deg, rgba(20,19,42,0.16) 0, rgba(20,19,42,0.16) 2px, transparent 2px, transparent 7px)'

const trust = [
  { icon: ShieldCheck, text: 'RGPD by design' },
  { icon: Lock, text: 'Escrow via Stripe' },
  { icon: Globe, text: 'EU hosting only' },
  { icon: Trash2, text: 'No permanent storage' },
]

const faqs = [
  { q: 'Is it free to list datasets?', a: 'Yes. Listing is completely free — datrust only takes a 10% commission when one of your datasets actually sells.' },
  { q: 'How do payouts work?', a: 'Buyers pay into escrow via Stripe. Once the dataset is delivered and verified, the funds (minus the 10% fee) are released to your connected Stripe account.' },
  { q: 'What does Premium unlock?', a: 'Column level answers from Datia, our AI assistant (schema, statistics and sample values, before you buy), a higher message limit, priority support and a premium badge. Cancel anytime from your profile.' },
  { q: 'Do you store my data?', a: 'No permanent storage. Everything is EU-hosted and RGPD-compliant; full files are delivered through time-limited signed URLs after purchase.' },
  { q: 'Is the quality report really free?', a: 'Yes — upload any file to get a quality score and a PII scan without listing it or paying anything.' },
]

export default function PricingPage() {
  const [role, setRole] = useState<'buy' | 'sell'>('buy')
  const [price, setPrice] = useState(50)
  const [sales, setSales] = useState(20)

  const gross = price * sales
  const fee = gross * 0.1
  const net = gross - fee

  return (
    <main style={{ background: 'var(--bg-primary)' }}>
      <Navbar />

      {/* Hero + role switch */}
      <section className="px-6 pt-36 pb-12 text-center">
        <div className="max-w-2xl mx-auto">
          <p className="font-mono text-xs tracking-[0.22em] uppercase mb-4" style={{ color: 'var(--accent-amber)' }}>Pricing</p>
          <h1 className="font-syne font-bold text-white" style={{ fontSize: 'clamp(32px, 4.5vw, 52px)', lineHeight: 1.1 }}>
            What brings you here?
          </h1>
          <p className="text-base mt-4 mb-8" style={{ color: 'var(--text-secondary)' }}>
            Pricing looks different depending on which side of the marketplace you’re on. Pick your side.
          </p>
          <div className="inline-flex p-1.5 rounded-2xl gap-1" style={{ background: 'var(--bg-card)', border: '1px solid var(--border)' }}>
            {([['buy', ShoppingCart, 'I’m buying data'], ['sell', Database, 'I’m selling data']] as const).map(([r, Icon, label]) => (
              <button key={r} onClick={() => setRole(r)}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-dm font-semibold transition-all"
                style={role === r
                  ? { background: 'var(--accent-amber)', color: '#14132A' }
                  : { color: 'var(--text-secondary)' }}>
                <Icon size={15} /> {label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* BUYER VIEW */}
      {role === 'buy' && (
        <section className="px-6 pb-16">
          <div className="max-w-4xl mx-auto grid md:grid-cols-2 gap-5 items-stretch">

            {/* Explore — free */}
            <div className="rounded-3xl p-7 flex flex-col" style={{ background: '#FBFAFF', boxShadow: '0 10px 30px rgba(20,19,42,0.25)' }}>
              <div className="rounded-2xl p-5 mb-6" style={{ background: '#A8E6B4' }}>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-sm font-dm" style={{ color: 'rgba(20,19,42,0.7)' }}>Explore — free forever</span>
                  <ArrowUpRight size={16} style={{ color: '#14132A' }} />
                </div>
                <p className="font-syne font-extrabold" style={{ color: '#14132A', fontSize: '44px', lineHeight: 1 }}>€0</p>
                <p className="text-xs font-dm mt-2" style={{ color: 'rgba(20,19,42,0.65)' }}>You only ever pay for datasets you buy.</p>
              </div>
              <ul className="space-y-3 mb-7 flex-1">
                {['Browse every verified dataset', 'Free quality report + PII scan on any file', 'Escrow-protected purchases', 'In-browser sample preview before you pay'].map((f) => (
                  <li key={f} className="flex items-start gap-2.5 text-sm font-dm" style={{ color: 'rgba(20,19,42,0.75)' }}>
                    <span className="w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5" style={{ background: 'rgba(123,199,158,0.35)' }}>
                      <Check size={12} style={{ color: '#14614B' }} />
                    </span>
                    {f}
                  </li>
                ))}
              </ul>
              <Link href="/auth/register" className="btn-secondary w-full justify-center" style={{ color: '#14132A', borderColor: 'rgba(20,19,42,0.25)' }}>
                Create free account <ArrowRight size={15} />
              </Link>
            </div>

            {/* Premium */}
            <div className="rounded-3xl p-7 flex flex-col" style={{ background: '#FBFAFF', boxShadow: '0 10px 30px rgba(20,19,42,0.25)' }}>
              <div className="rounded-2xl p-5 mb-6" style={{ background: '#C4B9F5' }}>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-sm font-dm flex items-center gap-1.5" style={{ color: 'rgba(20,19,42,0.7)' }}><Sparkles size={13} /> Premium</span>
                  <ArrowUpRight size={16} style={{ color: '#14132A' }} />
                </div>
                <p className="font-syne font-extrabold" style={{ color: '#14132A', fontSize: '44px', lineHeight: 1 }}>
                  €10<span className="text-lg font-bold" style={{ color: 'rgba(20,19,42,0.6)' }}>/mo</span>
                </p>
                <p className="text-xs font-dm mt-2" style={{ color: 'rgba(20,19,42,0.65)' }}>For buyers who ask a lot of questions.</p>
              </div>
              <ul className="space-y-3 mb-7 flex-1">
                {[{ icon: Bot, text: 'Column level answers from Datia' }, { icon: Bell, text: 'Category alerts for new datasets' }].map(({ icon: Icon, text }) => (
                  <li key={text} className="flex items-start gap-2.5 text-sm font-dm font-semibold" style={{ color: '#14132A' }}>
                    <span className="w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5" style={{ background: 'rgba(93,82,201,0.2)' }}>
                      <Icon size={12} style={{ color: '#5D52C9' }} />
                    </span>
                    {text}
                  </li>
                ))}
                {['Everything in Explore', 'Priority support', 'Premium profile badge'].map((f) => (
                  <li key={f} className="flex items-start gap-2.5 text-sm font-dm" style={{ color: 'rgba(20,19,42,0.75)' }}>
                    <span className="w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5" style={{ background: 'rgba(123,199,158,0.35)' }}>
                      <Check size={12} style={{ color: '#14614B' }} />
                    </span>
                    {f}
                  </li>
                ))}
              </ul>
              <GoPremiumButton />
            </div>
          </div>
        </section>
      )}

      {/* SELLER VIEW */}
      {role === 'sell' && (
        <section className="px-6 pb-16">
          <div className="max-w-4xl mx-auto rounded-3xl p-7 md:p-9" style={{ background: '#FBFAFF', boxShadow: '0 10px 30px rgba(20,19,42,0.25)' }}>
            <div className="grid md:grid-cols-[1fr_1.15fr] gap-8 items-start">

              {/* Left: the deal + sliders */}
              <div>
                <h2 className="font-syne font-bold text-2xl mb-2" style={{ color: '#14132A' }}>List free.<br />Keep 90%.</h2>
                <p className="text-sm mb-8" style={{ color: 'rgba(20,19,42,0.6)' }}>
                  No listing fees, no subscription. We take 10% only when you sell. Drag the sliders — see what you’d pocket.
                </p>

                <label className="block text-xs font-dm font-semibold mb-1.5" style={{ color: 'rgba(20,19,42,0.6)' }}>
                  Dataset price — <span style={{ color: '#14132A' }}>€{price}</span>
                </label>
                <input type="range" min={5} max={500} step={5} value={price} onChange={(e) => setPrice(Number(e.target.value))}
                  className="w-full mb-6" style={{ accentColor: '#14132A' }} />

                <label className="block text-xs font-dm font-semibold mb-1.5" style={{ color: 'rgba(20,19,42,0.6)' }}>
                  Sales per month — <span style={{ color: '#14132A' }}>{sales}</span>
                </label>
                <input type="range" min={1} max={100} value={sales} onChange={(e) => setSales(Number(e.target.value))}
                  className="w-full mb-8" style={{ accentColor: '#14132A' }} />

                <ul className="space-y-2.5">
                  {['Automatic PII scan + quality scoring', 'Escrow payouts via Stripe Connect', 'Verification & RGPD trust badges', 'Access the buyer request board'].map((f) => (
                    <li key={f} className="flex items-start gap-2.5 text-sm font-dm" style={{ color: 'rgba(20,19,42,0.75)' }}>
                      <span className="w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5" style={{ background: 'rgba(123,199,158,0.35)' }}>
                        <Check size={12} style={{ color: '#14614B' }} />
                      </span>
                      {f}
                    </li>
                  ))}
                </ul>
              </div>

              {/* Right: live result tiles */}
              <div className="flex flex-col gap-4">
                <div className="rounded-2xl p-6" style={{ background: '#A8E6B4' }}>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-sm font-dm" style={{ color: 'rgba(20,19,42,0.7)' }}>You keep, monthly</span>
                    <ArrowUpRight size={16} style={{ color: '#14132A' }} />
                  </div>
                  <p className="font-syne font-extrabold" style={{ color: '#14132A', fontSize: 'clamp(38px, 4vw, 54px)', lineHeight: 1 }}>
                    €{net.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                  </p>
                  {/* 90/10 split bar */}
                  <div className="relative h-3.5 rounded-full mt-5">
                    <div className="absolute inset-0 rounded-full" style={{ backgroundColor: 'rgba(20,19,42,0.08)', backgroundImage: hatchInk, border: '1px solid rgba(20,19,42,0.4)' }} />
                    <div className="absolute inset-y-0 left-0 rounded-full" style={{ width: '90%', background: '#14132A' }} />
                    <span className="absolute w-4 h-4 rounded-full" style={{ top: '50%', transform: 'translateY(-50%)', left: 'calc(90% - 8px)', background: '#C4B9F5', border: '2px solid #fff' }} />
                  </div>
                  <div className="flex justify-between mt-2 text-xs font-dm font-semibold" style={{ color: 'rgba(20,19,42,0.65)' }}>
                    <span>90% yours</span><span>10% datrust</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="rounded-2xl p-5" style={{ background: '#C4B9F5' }}>
                    <span className="text-xs font-dm" style={{ color: 'rgba(20,19,42,0.7)' }}>Gross sales</span>
                    <p className="font-syne font-extrabold mt-1" style={{ color: '#14132A', fontSize: '26px', lineHeight: 1 }}>€{gross.toLocaleString()}</p>
                  </div>
                  <div className="rounded-2xl p-5" style={{ background: 'rgba(20,19,42,0.06)', border: '1px solid rgba(20,19,42,0.12)' }}>
                    <span className="text-xs font-dm" style={{ color: 'rgba(20,19,42,0.6)' }}>datrust fee</span>
                    <p className="font-syne font-extrabold mt-1" style={{ color: 'rgba(20,19,42,0.55)', fontSize: '26px', lineHeight: 1 }}>−€{fee.toLocaleString(undefined, { maximumFractionDigits: 0 })}</p>
                  </div>
                </div>

                <Link href="/upload" className="btn-primary w-full justify-center mt-1">Start selling <ArrowRight size={15} /></Link>
                <p className="text-[11px] text-center" style={{ color: 'rgba(20,19,42,0.5)' }}>Illustrative — your real numbers depend on your prices and buyers.</p>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Trust bar */}
      <section className="px-6 pb-14">
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-center gap-x-10 gap-y-4">
          {trust.map(({ icon: Icon, text }) => (
            <span key={text} className="flex items-center gap-2 text-sm font-dm" style={{ color: 'var(--text-secondary)' }}>
              <Icon size={16} style={{ color: 'var(--accent-blue)' }} /> {text}
            </span>
          ))}
        </div>
      </section>

      {/* FAQ */}
      <section className="px-6 pb-20">
        <div className="max-w-3xl mx-auto">
          <h2 className="font-syne font-bold text-white text-3xl text-center mb-8">Questions, answered</h2>
          <div className="space-y-3">
            {faqs.map((f) => (
              <details key={f.q} className="card group" style={{ cursor: 'pointer' }}>
                <summary className="flex items-center justify-between font-dm font-semibold text-white list-none">
                  {f.q}
                  <span className="transition-transform group-open:rotate-45 text-xl leading-none" style={{ color: 'var(--accent-amber)' }}>+</span>
                </summary>
                <p className="text-sm mt-3 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Closing CTA — quiet */}
      <section className="px-6 pb-24 text-center" style={{ borderTop: '1px solid var(--border)', paddingTop: '4rem' }}>
        <h2 className="font-syne font-bold text-white text-2xl mb-2">Start free — no card required.</h2>
        <p className="text-sm mb-6" style={{ color: 'var(--text-muted)' }}>Create an account in seconds and buy data you can actually trust.</p>
        <div className="flex flex-wrap gap-3 justify-center">
          <Link href="/auth/register" className="btn-primary">Create free account</Link>
          <Link href="/report" className="btn-secondary">Get a free quality report</Link>
        </div>
      </section>

      {/* Footer */}
      <Footer />
    </main>
  )
}
