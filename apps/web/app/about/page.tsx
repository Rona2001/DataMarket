'use client'
import Link from 'next/link'
import { ShieldCheck, Gauge, Lock, Globe, ArrowRight, Sparkles } from 'lucide-react'
import Navbar from '@/components/layout/Navbar'
import Footer from '@/components/layout/Footer'

const VALUES = [
  {
    icon: ShieldCheck,
    title: 'Trust is earned, not declared',
    body: 'Nobody gets a "verified" badge by ticking a box. Every dataset goes through our pipeline — PII scan, quality scoring, schema checks — before it can be sold.',
  },
  {
    icon: Lock,
    title: 'Nobody pays on faith',
    body: 'Escrow by default. Money is only released to the seller once the data is delivered and verified. If something is off, the buyer is covered.',
  },
  {
    icon: Globe,
    title: 'European to the core',
    body: 'RGPD is not a compliance checkbox for us — it is the product. EU hosting, data minimisation, right to erasure. Made in France.',
  },
  {
    icon: Gauge,
    title: 'Radically transparent quality',
    body: 'Real sample rows, null rates, a 0–100 score and a letter grade — visible before you spend a cent. If a dataset is mediocre, you will see it.',
  },
]

export default function AboutPage() {
  return (
    <main style={{ background: 'var(--bg-primary)' }}>
      <Navbar />

      {/* Hero */}
      <section className="relative mesh-bg grid-overlay overflow-hidden px-6 pt-36 pb-20 text-center">
        <div className="absolute top-1/4 left-[18%] w-80 h-80 rounded-full opacity-20 blur-3xl pointer-events-none" style={{ background: 'radial-gradient(circle, #5D52C9, transparent)' }} />
        <div className="absolute bottom-0 right-[15%] w-72 h-72 rounded-full opacity-15 blur-3xl pointer-events-none" style={{ background: 'radial-gradient(circle, #F5A623, transparent)' }} />
        <div className="max-w-3xl mx-auto relative">
          <p className="font-mono text-xs tracking-[0.22em] uppercase mb-4" style={{ color: 'var(--accent-amber)' }}>About us</p>
          <h1 className="font-syne font-extrabold text-white tracking-tight" style={{ fontSize: 'clamp(36px, 5.5vw, 64px)', lineHeight: 1.08 }}>
            The data economy runs on trust.
            <br />
            <span style={{ color: 'var(--accent-blue)' }}>We decided to build it.</span>
          </h1>
          <p className="text-lg mt-7 leading-relaxed mx-auto" style={{ color: 'var(--text-secondary)', maxWidth: '560px' }}>
            datrust exists because buying a dataset shouldn't feel like buying a used car
            from a stranger. Verified quality, escrow payments, RGPD by design — that's the whole idea.
          </p>
        </div>
      </section>

      {/* Story */}
      <section className="px-6 py-20" style={{ background: 'var(--bg-secondary)', borderTop: '1px solid var(--border)', borderBottom: '1px solid var(--border)' }}>
        <div className="max-w-3xl mx-auto">
          <h2 className="font-syne font-bold text-2xl text-white mb-5 flex items-center gap-2.5">
            <Sparkles size={20} style={{ color: 'var(--accent-amber)' }} /> Why we started
          </h2>
          <div className="space-y-4 text-[15px] font-dm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
            <p>
              Every AI project, market study and research paper starts the same way: someone needs data.
              And then reality hits — datasets with no documentation, mystery licences, personal data
              hiding in column 14, and sellers you have to take entirely on faith.
            </p>
            <p>
              In Europe it's even harder. RGPD makes buying unverified data a legal risk, not just a
              quality risk. So most teams either scrape (badly), buy blind (riskily), or give up.
            </p>
            <p className="text-white font-medium">
              We built datrust to make the trustworthy path the easy path: every dataset scanned,
              scored and previewed before purchase, every payment held in escrow until delivery,
              every byte hosted in the EU.
            </p>
          </div>
        </div>
      </section>

      {/* Values */}
      <section className="px-6 py-20">
        <div className="max-w-5xl mx-auto">
          <h2 className="font-syne font-bold text-2xl text-white mb-10 text-center">What we believe</h2>
          <div className="grid sm:grid-cols-2 gap-5">
            {VALUES.map(({ icon: Icon, title, body }) => (
              <div key={title} className="card group">
                <div className="w-11 h-11 rounded-xl flex items-center justify-center mb-4 transition-transform group-hover:scale-110"
                  style={{ background: 'rgba(127,119,221,0.14)' }}>
                  <Icon size={19} style={{ color: 'var(--accent-blue)' }} />
                </div>
                <h3 className="font-syne font-bold text-white mb-2">{title}</h3>
                <p className="text-sm font-dm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>{body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="px-6 py-20 text-center">
        <div className="max-w-xl mx-auto">
          <h2 className="font-syne font-bold text-2xl text-white mb-4">Want to talk?</h2>
          <p className="text-sm font-dm mb-8" style={{ color: 'var(--text-secondary)' }}>
            Whether you're a buyer, a seller, or just curious about verified data — we answer everything.
          </p>
          <div className="flex items-center justify-center gap-3 flex-wrap">
            <Link href="/contact" className="btn-primary">Contact us <ArrowRight size={16} /></Link>
            <Link href="/browse" className="btn-secondary">Browse datasets</Link>
          </div>
        </div>
      </section>

      <Footer />
    </main>
  )
}
