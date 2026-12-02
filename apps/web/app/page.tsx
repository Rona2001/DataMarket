'use client'
import { useState, useRef, useEffect } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  ArrowRight, Shield, Lock, Globe, Check, Upload, Gauge, Wallet,
  Eye, BadgeCheck, Bot, ClipboardList, UserCheck, Trash2, ServerOff, Sparkles,
} from 'lucide-react'
import Navbar from '@/components/layout/Navbar'
import Footer from '@/components/layout/Footer'
import Wordmark from '@/components/ui/Wordmark'

const CATEGORIES = ['Healthcare data', 'Finance data', 'E-commerce reviews', 'Geo & mobility', 'NLP corpora', 'Government & open data']

const STEPS = [
  { n: '01', icon: Upload, title: 'Upload & describe', body: 'Sellers fill a structured form — category, schema, licence, price. No vague listings, ever.' },
  { n: '02', icon: Gauge, title: 'Verify & score', body: 'Our pipeline scans for PII and grades quality 0–100 across five dimensions — automatically.' },
  { n: '03', icon: Wallet, title: 'Buy with escrow', body: 'Funds are held until verification and delivery are confirmed. The seller only gets paid once you’re happy.' },
]

const FEATURES = [
  { icon: Eye, tag: 'Conversion lever', title: 'Sample-first checkout', body: 'See real rows, columns, and null-rates before you pay a cent — the preview is the whole point, not a tab.', href: '/browse' },
  { icon: Lock, tag: 'Core trust', title: 'Escrow payments', body: 'Money sits with Stripe until delivery and verification both clear. If something’s off, you’re covered.', href: '/browse' },
  { icon: BadgeCheck, tag: 'At a glance', title: 'Quality & licence badges', body: 'A score, an “RGPD clean” stamp, and a plain-language licence tag — earned automatically, never self-assigned.', href: '/browse' },
  { icon: Bot, tag: 'Premium', title: 'Ask the dataset a question', body: 'Datia, our AI assistant, answers from schema, stats, and sample only, never the full file, before you buy.', href: '/browse' },
  { icon: ClipboardList, tag: 'Useful on day one', title: 'Request board', body: 'Can’t find what you need? Describe it in a short survey and sellers who have it will respond.', href: '/requests' },
  { icon: UserCheck, tag: 'Trust layer', title: 'Seller quality profile', body: 'A public track record — datasets listed, average score, buyer ratings. Reputation you can build on.', href: '/browse' },
]

const RGPD = [
  { icon: Trash2, title: 'Minimisation by default', body: 'Uploads go to temporary storage. Files are never kept longer than the verification and delivery window.' },
  { icon: Globe, title: 'EU hosting, always', body: 'Every byte stays on European infrastructure. No exceptions, no fine print.' },
  { icon: ServerOff, title: 'Right to erasure, built in', body: 'One request wipes your data across every store — with a provable audit trail, not a promise.' },
]

const TRUST_BAR = [
  { icon: Shield, label: 'RGPD by design' },
  { icon: Lock, label: 'Escrow via Stripe Connect' },
  { icon: Globe, label: 'EU hosting only' },
  { icon: Check, label: 'No permanent data storage' },
]

function Robot() {
  return (
    <svg width="200" height="230" viewBox="0 0 200 230" fill="none" className="animate-float" style={{ animationDuration: '5s' }}>
      {/* antenna */}
      <line x1="100" y1="30" x2="100" y2="58" stroke="#F5A623" strokeWidth="4" strokeLinecap="round" />
      <circle cx="100" cy="26" r="7" fill="#F5A623" />
      {/* head */}
      <rect x="52" y="56" width="96" height="82" rx="26" fill="#5D52C9" />
      <rect x="52" y="56" width="96" height="82" rx="26" fill="url(#g)" fillOpacity="0.35" />
      {/* visor */}
      <rect x="66" y="80" width="68" height="34" rx="17" fill="#14132A" />
      <circle cx="88" cy="97" r="7" fill="#F5A623" />
      <circle cx="112" cy="97" r="7" fill="#7BC79E" />
      {/* smile */}
      <path d="M86 122 q14 10 28 0" stroke="#C9C4F5" strokeWidth="3" strokeLinecap="round" fill="none" />
      {/* body */}
      <rect x="64" y="146" width="72" height="56" rx="18" fill="#7F77DD" />
      <rect x="80" y="160" width="40" height="10" rx="5" fill="#14132A" opacity="0.4" />
      <circle cx="100" cy="184" r="6" fill="#F5A623" />
      {/* arms */}
      <rect x="40" y="150" width="14" height="40" rx="7" fill="#5D52C9" />
      <rect x="146" y="150" width="14" height="40" rx="7" fill="#5D52C9" />
      <defs>
        <linearGradient id="g" x1="52" y1="56" x2="148" y2="138" gradientUnits="userSpaceOnUse">
          <stop stopColor="#C9C4F5" /><stop offset="1" stopColor="#5D52C9" />
        </linearGradient>
      </defs>
    </svg>
  )
}

function HeroStage() {
  const trackRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let raf = 0
    const loop = () => {
      const track = trackRef.current
      if (track) {
        const cx = window.innerWidth / 2
        track.querySelectorAll<HTMLElement>('[data-chip]').forEach((el) => {
          const r = el.getBoundingClientRect()
          const mid = r.left + r.width / 2
          const t = Math.max(0, 1 - Math.abs(mid - cx) / 150)   // 1 at centre → 0 away
          const s = 1 + 0.22 * t
          el.style.transform = `translateY(${(-22 * t).toFixed(1)}px) scale(${s.toFixed(3)})`
          el.style.zIndex = t > 0.5 ? '6' : '1'
          el.classList.toggle('lit', t > 0.5)
        })
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [])

  return (
    <div className="relative">
      <div className="flex flex-col items-center">
        <div style={{ transform: 'scale(0.82)', transformOrigin: 'bottom center' }}><Robot /></div>
        <div className="beam" />
      </div>
      {/* marquee: clip only horizontally so lifted chips can rise freely above the row */}
      <div className="pt-5" style={{ overflowX: 'clip' }}>
        <div ref={trackRef} className="flex gap-5 w-max animate-marquee px-3">
          {[...CATEGORIES, ...CATEGORIES, ...CATEGORIES, ...CATEGORIES].map((c, i) => (
            <span key={i} data-chip className="chip">{c}</span>
          ))}
        </div>
      </div>
    </div>
  )
}

export default function HomePage() {
  const router = useRouter()
  const [email, setEmail] = useState('')

  const joinWaitlist = (e: React.FormEvent) => {
    e.preventDefault()
    router.push(`/auth/register${email ? `?email=${encodeURIComponent(email)}` : ''}`)
  }

  return (
    <main style={{ background: 'var(--bg-primary)' }}>
      <Navbar />

      {/* ── HERO ─────────────────────────────────────────── */}
      <section className="relative flex flex-col items-center justify-center mesh-bg grid-overlay overflow-hidden px-6 pt-32 pb-10" style={{ minHeight: '72vh' }}>
        <div className="absolute top-1/4 left-[15%] w-96 h-96 rounded-full opacity-25 blur-3xl pointer-events-none" style={{ background: 'radial-gradient(circle, #5D52C9, transparent)' }} />
        <div className="absolute bottom-1/4 right-[15%] w-80 h-80 rounded-full opacity-15 blur-3xl pointer-events-none" style={{ background: 'radial-gradient(circle, #F5A623, transparent)' }} />

        <div className="max-w-4xl mx-auto text-center relative">
          <h1 className="font-syne font-extrabold tracking-tight" style={{ fontSize: 'clamp(44px, 7vw, 92px)', lineHeight: 1.04 }}>
            Data you can actually trust
            <br />
            <span className="highlight-block" style={{ marginTop: '0.24em' }}>, for once.</span>
          </h1>
          <p className="text-lg md:text-xl mt-8 mb-9 leading-relaxed mx-auto" style={{ color: 'var(--text-secondary)', maxWidth: '640px' }}>
            Every dataset on datrust is scanned for PII, scored for quality, and held in escrow until you’re sure.
            No more buying files from strangers on faith.
          </p>
          <div className="flex flex-wrap gap-4 justify-center">
            <Link href="/report" className="btn-primary text-base px-7 py-3.5">Get a free quality report</Link>
            <Link href="/browse" className="btn-secondary text-base px-7 py-3.5">Browse datasets</Link>
          </div>
          <p className="text-sm mt-5" style={{ color: 'var(--text-muted)' }}>
            Quality score and PII scan on any file, in about a minute. No account, and your file is never stored.
          </p>
        </div>

      </section>

      {/* ── ROBOT SPOTLIGHT STRIP ────────────────────────── */}
      <section className="relative pb-12" style={{ background: 'var(--bg-primary)' }}>
        <HeroStage />
      </section>

      {/* ── TRUST BAR ────────────────────────────────────── */}
      <section style={{ background: 'var(--bg-secondary)', borderTop: '1px solid var(--border)', borderBottom: '1px solid var(--border)' }}>
        <div className="max-w-6xl mx-auto px-6 py-5 flex flex-wrap items-center justify-center gap-x-10 gap-y-3">
          {TRUST_BAR.map(({ icon: Icon, label }) => (
            <span key={label} className="flex items-center gap-2 text-sm font-dm font-medium" style={{ color: 'var(--text-secondary)' }}>
              <Icon size={16} style={{ color: 'var(--accent-amber)' }} /> {label}
            </span>
          ))}
        </div>
      </section>

      {/* ── HOW IT WORKS ─────────────────────────────────── */}
      <section id="how" className="py-24 px-6">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-14">
            <span className="badge badge-amber mb-4">How it works</span>
            <h2 className="font-syne font-extrabold text-4xl md:text-5xl tracking-tight mx-auto" style={{ maxWidth: '760px' }}>
              Meet the crew that keeps your data <span className="highlight">honest.</span>
            </h2>
          </div>
          <div className="grid md:grid-cols-3 gap-6">
            {STEPS.map(({ n, icon: Icon, title, body }) => (
              <div key={n} className="card">
                <div className="flex items-center justify-between mb-5">
                  <div className="w-12 h-12 rounded-xl flex items-center justify-center" style={{ background: 'rgba(245,166,35,0.14)' }}>
                    <Icon size={22} style={{ color: 'var(--accent-amber)' }} />
                  </div>
                  <span className="font-syne font-extrabold text-3xl" style={{ color: 'rgba(255,255,255,0.08)' }}>{n}</span>
                </div>
                <h3 className="font-syne font-bold text-white text-lg mb-2">{title}</h3>
                <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>{body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── PLATFORM ─────────────────────────────────────── */}
      <section id="features" className="py-24 px-6" style={{ background: 'var(--bg-secondary)' }}>
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-14">
            <span className="badge badge-violet mb-4">The platform</span>
            <h2 className="font-syne font-extrabold text-4xl md:text-5xl tracking-tight mx-auto mb-4" style={{ maxWidth: '820px' }}>
              Built so trust isn’t a <span className="highlight">leap of faith.</span>
            </h2>
            <p className="text-lg max-w-2xl mx-auto" style={{ color: 'var(--text-secondary)' }}>
              Every feature exists to answer one question: why would I pay a stranger for a file? Here’s how we answer it.
            </p>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {FEATURES.map(({ icon: Icon, tag, title, body, href }) => (
              <Link key={title} href={href} className="card group block">
                <div className="flex items-center justify-between mb-4">
                  <div className="w-11 h-11 rounded-xl flex items-center justify-center" style={{ background: 'rgba(127,119,221,0.16)' }}>
                    <Icon size={20} style={{ color: '#C9C4F5' }} />
                  </div>
                  <span className="badge badge-amber">{tag}</span>
                </div>
                <h3 className="font-syne font-bold text-white text-lg mb-2 group-hover:text-amber-300 transition-colors">{title}</h3>
                <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>{body}</p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ── CHATBOT ──────────────────────────────────────── */}
      <section id="chatbot" className="py-24 px-6">
        <div className="max-w-6xl mx-auto grid lg:grid-cols-2 gap-14 items-center">
          <div>
            <span className="badge badge-amber mb-4"><Sparkles size={12} /> Premium feature</span>
            <h2 className="font-syne font-extrabold text-4xl md:text-5xl tracking-tight mb-5">
              Talk to the data<br /><span className="highlight">before you buy it.</span>
            </h2>
            <p className="text-lg mb-6 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              Ask about coverage, structure, and fit — get answers grounded in the schema, profiling stats, and sample only.
            </p>
            <ul className="space-y-3">
              {[
                'Never touches the full file — schema & sample only',
                'Every answer flagged “based on sample and metadata”',
                'Powered by AI, grounded in the verification data',
              ].map((t) => (
                <li key={t} className="flex items-start gap-3 text-sm" style={{ color: 'var(--text-secondary)' }}>
                  <Check size={17} className="mt-0.5 shrink-0" style={{ color: 'var(--success)' }} /><span>{t}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="card-neon">
            <p className="text-xs font-mono mb-4" style={{ color: 'var(--text-muted)' }}>french_nlp_corpus.csv — dataset chat</p>
            <div className="space-y-3">
              <div className="flex justify-end">
                <div className="rounded-xl rounded-br-sm px-3.5 py-2.5 text-sm max-w-[85%]" style={{ background: 'rgba(127,119,221,0.18)', color: 'var(--text-primary)' }}>
                  Does this cover customer support tickets or just product reviews?
                </div>
              </div>
              <div className="flex gap-2 items-start">
                <div className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0" style={{ background: 'rgba(245,166,35,0.16)' }}>
                  <Bot size={14} style={{ color: 'var(--accent-amber)' }} />
                </div>
                <div className="rounded-xl rounded-tl-sm px-3.5 py-2.5 text-sm" style={{ background: 'var(--bg-secondary)', color: 'var(--text-secondary)' }}>
                  Based on the schema, it’s 84% product reviews and 16% support replies, tagged by <code className="font-mono" style={{ color: '#C9C4F5' }}>source_type</code>. 340k rows, French only.
                  <span className="block mt-2 text-[11px]" style={{ color: 'var(--text-muted)' }}>Based on the sample and metadata.</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── RGPD ─────────────────────────────────────────── */}
      <section id="trust" className="py-24 px-6" style={{ background: 'var(--bg-secondary)' }}>
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-14">
            <span className="badge badge-green mb-4">Not a checkbox</span>
            <h2 className="font-syne font-extrabold text-4xl md:text-5xl tracking-tight mx-auto" style={{ maxWidth: '840px' }}>
              Compliance is the <span className="highlight">architecture,</span> not an afterthought.
            </h2>
          </div>
          <div className="grid md:grid-cols-3 gap-6">
            {RGPD.map(({ icon: Icon, title, body }) => (
              <div key={title} className="card">
                <div className="w-12 h-12 rounded-xl flex items-center justify-center mb-5" style={{ background: 'rgba(123,199,158,0.14)' }}>
                  <Icon size={22} style={{ color: 'var(--success)' }} />
                </div>
                <h3 className="font-syne font-bold text-white text-lg mb-2">{title}</h3>
                <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>{body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── FOUNDER QUOTE ────────────────────────────────── */}
      <section className="py-24 px-6">
        <div className="max-w-3xl mx-auto text-center">
          <p className="font-syne font-bold text-2xl md:text-3xl leading-snug mb-8" style={{ color: 'var(--text-primary)' }}>
            “We built the free quality report because trust shouldn’t require a sale first. Upload a file, get your
            score and PII scan — <span className="accent-text">no strings.</span>”
          </p>
          <div className="flex items-center justify-center gap-3 mb-8">
            <div className="w-11 h-11 rounded-full flex items-center justify-center font-syne font-bold text-white" style={{ background: 'linear-gradient(135deg, #7F77DD, #5D52C9)' }}>R</div>
            <div className="text-left">
              <p className="font-dm font-semibold text-white text-sm">Rona Nasro</p>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>Co-founder & CEO, datrust</p>
            </div>
          </div>
          <Link href="/report" className="btn-primary inline-flex px-6 py-3">Get your free quality report <ArrowRight size={16} /></Link>
        </div>
      </section>

      {/* ── WAITLIST CTA ─────────────────────────────────── */}
      <section id="signup" className="py-24 px-6" style={{ background: 'var(--bg-secondary)' }}>
        <div className="max-w-2xl mx-auto text-center">
          <h2 className="font-syne font-extrabold text-4xl md:text-5xl tracking-tight mb-4">
            Get in before the <span className="highlight">doors open.</span>
          </h2>
          <p className="text-lg mb-8" style={{ color: 'var(--text-secondary)' }}>
            Join the waitlist and we’ll email you the moment your access is ready — plus the occasional look behind the scenes.
          </p>
          <form onSubmit={joinWaitlist} className="flex flex-col sm:flex-row gap-3 max-w-md mx-auto">
            <input type="email" className="input flex-1" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
            <button type="submit" className="btn-primary justify-center px-6 whitespace-nowrap">Join waitlist</button>
          </form>
          <p className="text-xs mt-4" style={{ color: 'var(--text-muted)' }}>No spam. Unsubscribe anytime. Rona reads every reply.</p>
        </div>
      </section>

      {/* ── FOOTER ───────────────────────────────────────── */}
      <Footer />
    </main>
  )
}
