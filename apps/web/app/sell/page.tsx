import type { Metadata } from 'next'
import Link from 'next/link'
import {
  ArrowRight, Upload, ScanSearch, Rocket, Wallet,
  Check, X, ShieldCheck, Scale, Clock,
} from 'lucide-react'
import Navbar from '@/components/layout/Navbar'
import Footer from '@/components/layout/Footer'
import QualityDimensions from '@/components/ui/QualityDimensions'

export const metadata: Metadata = {
  title: 'Sell your data on datrust | Free listing, 90 % yours',
  description: 'List a dataset for free, get it scored and PII scanned automatically, and keep 90 % of every sale. What you can list, what you earn, how long it takes and where you stand legally.',
}

const STEPS = [
  { icon: Upload, time: '5 minutes', title: 'Upload your file', body: 'CSV, JSON, Parquet or Excel. Add a title, a category and a price. Listing costs nothing.' },
  { icon: ScanSearch, time: 'A few minutes', title: 'Automatic verification', body: 'We profile the file, score it across five dimensions and scan it for personal data. You get the full report, whether or not you publish.' },
  { icon: Rocket, time: 'When you decide', title: 'You publish', body: 'Nothing goes live automatically. You see the score and the PII findings first, then choose to publish or fix and resubmit.' },
  { icon: Wallet, time: 'After delivery', title: 'You get paid', body: 'The buyer pays into escrow. Once the dataset is delivered and the contestation window closes, 90 % is released to your Stripe account.' },
]

const CAN_LIST = [
  'Data you collected or produced yourself',
  'Aggregated or anonymised operational data',
  'Sensor, geospatial, financial or scientific measurements',
  'Public or open data you have genuinely enriched',
  'Data you hold a valid licence to resell',
]

const CANNOT_LIST = [
  'Personal data of any kind. The scan rejects it automatically',
  'Scraped data that breaches a site terms of use',
  'Data covered by a confidentiality or client agreement',
  'Databases protected by someone else rights',
  'Credentials, health records or anything special category',
]

export default function SellPage() {
  return (
    <div className="min-h-screen flex flex-col" style={{ background: 'var(--bg-primary)' }}>
      <Navbar />

      <main className="pt-[72px] flex-1">
        {/* Hero */}
        <section className="relative overflow-hidden mesh-bg">
          <div className="absolute top-1/4 left-[12%] w-96 h-96 rounded-full opacity-20 blur-3xl pointer-events-none"
            style={{ background: 'radial-gradient(circle, #5D52C9, transparent)' }} />
          <div className="max-w-5xl mx-auto px-6 py-16 relative">
            <span className="badge badge-violet mb-5">For sellers</span>
            <h1 className="font-syne font-bold text-4xl md:text-5xl text-white leading-tight mb-5 max-w-2xl">
              Sell data you can stand behind.
            </h1>
            <p className="text-base font-dm leading-relaxed max-w-xl mb-8" style={{ color: 'var(--text-secondary)' }}>
              Listing is free. Every dataset is scored and scanned for personal data before it goes
              live, so buyers can see exactly what they are getting and you are not asked to prove it
              in an email thread. You keep 90 % of every sale.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link href="/upload" className="btn-primary text-base px-7 py-3.5">
                List a dataset <ArrowRight size={16} />
              </Link>
              <Link href="/report" className="btn-secondary text-base px-7 py-3.5">
                Check a file first, free
              </Link>
            </div>
            <p className="text-xs font-dm mt-4" style={{ color: 'var(--text-muted)' }}>
              No listing fee. No subscription. No exclusivity.
            </p>
          </div>
        </section>

        {/* What you earn */}
        <section className="max-w-5xl mx-auto px-6 py-14">
          <h2 className="font-syne font-bold text-2xl text-white mb-6">What you earn</h2>
          <div className="grid sm:grid-cols-3 gap-5">
            <div className="rounded-3xl p-7" style={{ background: '#A8E6B4' }}>
              <p className="font-syne font-extrabold" style={{ color: '#14132A', fontSize: '52px', lineHeight: 1 }}>90 %</p>
              <p className="text-sm font-dm mt-2" style={{ color: 'rgba(20,19,42,0.7)' }}>
                of every sale reaches you. datrust takes 10 %, and only when a dataset actually sells.
              </p>
            </div>
            <div className="card flex flex-col justify-center">
              <p className="font-syne font-bold text-white text-3xl mb-1.5">€0</p>
              <p className="text-sm font-dm" style={{ color: 'var(--text-secondary)' }}>
                to list, to be verified, and to stay listed. There is no monthly fee.
              </p>
            </div>
            <div className="card flex flex-col justify-center">
              <p className="font-syne font-bold text-white text-3xl mb-1.5">You set it</p>
              <p className="text-sm font-dm" style={{ color: 'var(--text-secondary)' }}>
                Your price, your licence terms. You can also list a dataset for free to build a track record.
              </p>
            </div>
          </div>
          <p className="text-sm font-dm mt-5" style={{ color: 'var(--text-muted)' }}>
            Payouts run through Stripe Connect. You connect your account once, then buyer funds are held
            in escrow and released to you after delivery.
          </p>
        </section>

        {/* How long it takes */}
        <section style={{ background: 'var(--bg-secondary)', borderTop: '1px solid var(--border)', borderBottom: '1px solid var(--border)' }}>
          <div className="max-w-5xl mx-auto px-6 py-14">
            <h2 className="font-syne font-bold text-2xl text-white mb-2">How long it takes</h2>
            <p className="text-sm font-dm mb-8" style={{ color: 'var(--text-secondary)' }}>
              From file to live listing, usually in under a quarter of an hour of your time.
            </p>
            <div className="grid md:grid-cols-4 gap-5">
              {STEPS.map(({ icon: Icon, time, title, body }, i) => (
                <div key={title} className="card">
                  <div className="flex items-center gap-2.5 mb-3">
                    <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                      style={{ background: 'var(--accent-gradient)' }}>
                      <Icon size={16} className="text-white" />
                    </div>
                    <span className="font-mono text-xs" style={{ color: 'var(--text-muted)' }}>0{i + 1}</span>
                  </div>
                  <h3 className="font-syne font-semibold text-white text-base mb-1">{title}</h3>
                  <p className="flex items-center gap-1.5 text-xs font-dm mb-2" style={{ color: 'var(--accent-amber)' }}>
                    <Clock size={11} /> {time}
                  </p>
                  <p className="text-sm font-dm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>{body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* What you can list */}
        <section className="max-w-5xl mx-auto px-6 py-14">
          <h2 className="font-syne font-bold text-2xl text-white mb-6">What you can list</h2>
          <div className="grid md:grid-cols-2 gap-5">
            <div className="card">
              <h3 className="font-syne font-semibold text-white mb-4 flex items-center gap-2">
                <span className="w-6 h-6 rounded-full flex items-center justify-center" style={{ background: 'rgba(123,199,158,0.18)' }}>
                  <Check size={13} style={{ color: '#7BC79E' }} />
                </span>
                Welcome here
              </h3>
              <ul className="space-y-2.5">
                {CAN_LIST.map((item) => (
                  <li key={item} className="flex gap-2.5 text-sm font-dm" style={{ color: 'var(--text-secondary)' }}>
                    <Check size={15} className="shrink-0 mt-0.5" style={{ color: '#7BC79E' }} />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
            <div className="card">
              <h3 className="font-syne font-semibold text-white mb-4 flex items-center gap-2">
                <span className="w-6 h-6 rounded-full flex items-center justify-center" style={{ background: 'rgba(255,138,128,0.16)' }}>
                  <X size={13} style={{ color: '#FF8A80' }} />
                </span>
                Not accepted
              </h3>
              <ul className="space-y-2.5">
                {CANNOT_LIST.map((item) => (
                  <li key={item} className="flex gap-2.5 text-sm font-dm" style={{ color: 'var(--text-secondary)' }}>
                    <X size={15} className="shrink-0 mt-0.5" style={{ color: '#FF8A80' }} />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* How your dataset is scored */}
        <section style={{ background: 'var(--bg-secondary)', borderTop: '1px solid var(--border)', borderBottom: '1px solid var(--border)' }}>
          <div className="max-w-5xl mx-auto px-6 py-14">
            <h2 className="font-syne font-bold text-2xl text-white mb-2">How your dataset is scored</h2>
            <p className="text-sm font-dm mb-8 max-w-2xl" style={{ color: 'var(--text-secondary)' }}>
              The same five dimensions every buyer sees on your listing. You get the full breakdown
              before you publish, so nothing about your score is a surprise.
            </p>
            <QualityDimensions />
          </div>
        </section>

        {/* Legal exposure */}
        <section className="max-w-5xl mx-auto px-6 py-14">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
              style={{ background: 'rgba(245,166,35,0.16)' }}>
              <Scale size={19} style={{ color: 'var(--accent-amber)' }} />
            </div>
            <h2 className="font-syne font-bold text-2xl text-white">Where you stand legally</h2>
          </div>
          <div className="card space-y-4">
            <p className="text-sm font-dm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              The honest answer: <strong className="text-white">you remain responsible for the data you
              list.</strong> You warrant that you hold the rights to sell it, that it was collected
              lawfully, and that what you declare about its provenance and licence is accurate. No
              platform can take that off your hands, and any that claims otherwise is worth a second look.
            </p>
            <p className="text-sm font-dm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              What we do is narrow the ways you can get it wrong by accident. Every file is scanned for
              personal data before it can go live, and if the scan finds any, the dataset is rejected
              and cannot be published. You see exactly which columns were flagged, so you can anonymise
              them and resubmit at no cost. Most exposure in practice comes from data someone did not
              realise was personal, and that is precisely what the scan is there to catch.
            </p>
            <div className="p-4 rounded-xl" style={{ background: 'rgba(123,199,158,0.10)', border: '1px solid rgba(123,199,158,0.25)' }}>
              <p className="flex items-start gap-2 text-sm font-dm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                <ShieldCheck size={16} className="shrink-0 mt-0.5" style={{ color: '#7BC79E' }} />
                <span>
                  If you are unsure about a file, run it through the{' '}
                  <Link href="/report" className="accent-text hover:underline">free quality report</Link>{' '}
                  before you list it. No account needed, and the file is analysed in memory then
                  destroyed. It tells you what personal data it contains without you having to commit
                  to anything.
                </span>
              </p>
            </div>
            <p className="text-xs font-dm" style={{ color: 'var(--text-muted)' }}>
              The full allocation of responsibility between sellers, buyers and the platform is set out
              in our <Link href="/legal/cgu" className="accent-text hover:underline">conditions générales</Link>,
              articles 4 and 9.
            </p>
          </div>
        </section>

        {/* CTA */}
        <section className="max-w-5xl mx-auto px-6 pb-20">
          <div className="card-neon text-center py-14 px-6">
            <h2 className="font-syne font-bold text-white text-2xl mb-3">Ready to list your first dataset?</h2>
            <p className="text-sm font-dm mb-7 max-w-lg mx-auto" style={{ color: 'var(--text-secondary)' }}>
              It costs nothing to find out what your data scores. You decide whether to publish once you
              have seen the report.
            </p>
            <div className="flex flex-wrap gap-3 justify-center">
              <Link href="/upload" className="btn-primary px-7 py-3.5">List a dataset <ArrowRight size={16} /></Link>
              <Link href="/pricing" className="btn-secondary px-7 py-3.5">See the earnings calculator</Link>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  )
}
