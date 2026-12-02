import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowRight, Scale, ShieldCheck, Undo2, FileCheck2 } from 'lucide-react'
import Navbar from '@/components/layout/Navbar'
import Footer from '@/components/layout/Footer'
import QualityDimensions from '@/components/ui/QualityDimensions'

export const metadata: Metadata = {
  title: 'How verification, disputes and licences work | datrust',
  description: 'The five dimensions behind every quality score, what happens when a dataset is not what it claimed, and who is liable if a seller got the provenance wrong.',
}

const DISPUTE_STEPS = [
  { title: 'You raise it', body: 'From your dashboard, within 14 days of delivery. You say what does not match the description.' },
  { title: 'The money stops', body: 'Funds are already in escrow. They stay there while we look, so nothing has reached the seller yet.' },
  { title: 'We look at both sides', body: 'Your account, the seller response, and the verification report generated when the dataset was listed.' },
  { title: 'We decide, in writing', body: 'Within 10 working days, with the reasoning. If you are right, you are refunded in full to your card. Not a credit.' },
]

export default function TrustPage() {
  return (
    <div className="min-h-screen flex flex-col" style={{ background: 'var(--bg-primary)' }}>
      <Navbar />

      <main className="pt-[72px] flex-1">
        <section className="relative overflow-hidden mesh-bg">
          <div className="absolute top-1/4 right-[12%] w-96 h-96 rounded-full opacity-20 blur-3xl pointer-events-none"
            style={{ background: 'radial-gradient(circle, #5D52C9, transparent)' }} />
          <div className="max-w-4xl mx-auto px-6 py-16 relative">
            <span className="badge badge-violet mb-5">Before you buy</span>
            <h1 className="font-syne font-bold text-4xl md:text-5xl text-white leading-tight mb-5">
              What the score means, and what happens if we got it wrong.
            </h1>
            <p className="text-base font-dm leading-relaxed max-w-2xl" style={{ color: 'var(--text-secondary)' }}>
              Three questions worth answering before you spend anything: how a dataset earns its number,
              what you can do if it turns out not to match, and who carries the risk if a seller was
              wrong about where the data came from.
            </p>
          </div>
        </section>

        {/* Quality score */}
        <section className="max-w-4xl mx-auto px-6 py-14">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0" style={{ background: 'rgba(127,119,221,0.16)' }}>
              <FileCheck2 size={19} style={{ color: 'var(--accent-blue)' }} />
            </div>
            <h2 className="font-syne font-bold text-2xl text-white">What the quality score measures</h2>
          </div>
          <p className="text-sm font-dm leading-relaxed mb-8 max-w-2xl" style={{ color: 'var(--text-secondary)' }}>
            Every dataset is profiled automatically before it can be listed. Five dimensions, weighted,
            combined into one number from 0 to 100. Here is exactly what goes into it.
          </p>
          <QualityDimensions />
          <div className="card mt-5" style={{ borderColor: 'rgba(123,199,158,0.35)' }}>
            <h3 className="font-syne font-semibold text-white mb-2">No personal data, as a hard rule</h3>
            <p className="text-sm font-dm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              datrust is not a data broker. If the automatic scan finds personal data in a file, that
              file is rejected and cannot be published, and a seller declaration cannot override the
              scan. Nothing reaches the marketplace without passing it.
            </p>
          </div>
          <div className="card mt-4">
            <p className="text-sm font-dm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              This is an automated check on the shape of the data, and we would rather say so plainly.
              It tells you whether a file is complete, coherent, documented, big enough and clean of
              personal data. It cannot tell you whether the numbers in it are true, or whether the
              seller really collected them the way they say. That is what the escrow window and the
              dispute process below are for.
            </p>
          </div>
        </section>

        {/* Disputes */}
        <section style={{ background: 'var(--bg-secondary)', borderTop: '1px solid var(--border)', borderBottom: '1px solid var(--border)' }}>
          <div className="max-w-4xl mx-auto px-6 py-14">
            <div className="flex items-center gap-3 mb-3">
              <div className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0" style={{ background: 'rgba(245,166,35,0.16)' }}>
                <Undo2 size={19} style={{ color: 'var(--accent-amber)' }} />
              </div>
              <h2 className="font-syne font-bold text-2xl text-white">If a dataset is not what it claimed</h2>
            </div>
            <p className="text-sm font-dm leading-relaxed mb-8 max-w-2xl" style={{ color: 'var(--text-secondary)' }}>
              You can contest a purchase when the file does not match its description, the announced
              metadata is plainly wrong, it is unusable, or it contains personal data that was never declared.
            </p>

            <div className="grid sm:grid-cols-2 gap-4 mb-6">
              {DISPUTE_STEPS.map((s, i) => (
                <div key={s.title} className="card">
                  <span className="font-mono text-xs" style={{ color: 'var(--text-muted)' }}>0{i + 1}</span>
                  <h3 className="font-syne font-semibold text-white text-base mt-1 mb-1.5">{s.title}</h3>
                  <p className="text-sm font-dm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>{s.body}</p>
                </div>
              ))}
            </div>

            <div className="card">
              <p className="text-sm font-dm leading-relaxed mb-2" style={{ color: 'var(--text-secondary)' }}>
                <strong className="text-white">Who decides.</strong> The datrust team. We are the
                intermediary, so we are the ones who arbitrate, and we tell you why. A seller who gets
                this wrong repeatedly loses their listings and their account.
              </p>
              <p className="text-xs font-dm" style={{ color: 'var(--text-muted)' }}>
                Timings and the full procedure are in our{' '}
                <Link href="/legal/cgu" className="accent-text hover:underline">conditions générales</Link>, article 8.
              </p>
            </div>
          </div>
        </section>

        {/* Licence and liability */}
        <section className="max-w-4xl mx-auto px-6 py-14">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0" style={{ background: 'rgba(123,199,158,0.16)' }}>
              <Scale size={19} style={{ color: '#7BC79E' }} />
            </div>
            <h2 className="font-syne font-bold text-2xl text-white">Licence and liability</h2>
          </div>
          <p className="text-sm font-dm leading-relaxed mb-6 max-w-2xl" style={{ color: 'var(--text-secondary)' }}>
            The question nobody likes to put in writing: if a seller lied about provenance and you
            trained a model on the data, who is exposed?
          </p>

          <div className="space-y-4">
            <div className="card">
              <h3 className="font-syne font-semibold text-white mb-2">The seller carries it</h3>
              <p className="text-sm font-dm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                Every seller warrants, per listing, that they hold the rights to sell the data, that it
                was collected lawfully, and that the provenance and licence they declared are accurate.
                If that warranty is false, the liability is theirs, not yours and not ours.
              </p>
            </div>
            <div className="card">
              <h3 className="font-syne font-semibold text-white mb-2">What you get from us</h3>
              <p className="text-sm font-dm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                A full refund under the process above, the verification report and PII scan we ran at
                listing time, and the seller declarations on record. Those are the documents you would
                need to show you carried out reasonable diligence. Our own liability is capped at what
                you paid for the transaction, and we would rather you know that up front than discover
                it in a clause.
              </p>
            </div>
            <div className="card">
              <h3 className="font-syne font-semibold text-white mb-2">What you should still check</h3>
              <p className="text-sm font-dm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                The licence on the listing tells you what you are allowed to do with the file. Training
                a model is not automatically covered by every licence, so if that is your use case,
                read that field before buying and ask us if it is ambiguous. Redistribution and resale
                are not permitted unless the licence explicitly says so.
              </p>
            </div>
          </div>

          <div className="p-4 rounded-xl mt-5" style={{ background: 'rgba(123,199,158,0.10)', border: '1px solid rgba(123,199,158,0.25)' }}>
            <p className="flex items-start gap-2 text-sm font-dm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              <ShieldCheck size={16} className="shrink-0 mt-0.5" style={{ color: '#7BC79E' }} />
              <span>
                Full wording in our{' '}
                <Link href="/legal/cgu" className="accent-text hover:underline">conditions générales</Link>,
                articles 4, 5 and 9. Written to be read, not to be survived.
              </span>
            </p>
          </div>
        </section>

        <section className="max-w-4xl mx-auto px-6 pb-20">
          <div className="card-neon text-center py-12 px-6">
            <h2 className="font-syne font-bold text-white text-2xl mb-3">Try it on your own file first</h2>
            <p className="text-sm font-dm mb-7 max-w-lg mx-auto" style={{ color: 'var(--text-secondary)' }}>
              The same scoring engine, free, on any file you have. No account, and your file is analysed
              in memory then destroyed.
            </p>
            <div className="flex flex-wrap gap-3 justify-center">
              <Link href="/report" className="btn-primary px-7 py-3.5">Get a free quality report <ArrowRight size={16} /></Link>
              <Link href="/browse" className="btn-secondary px-7 py-3.5">Browse datasets</Link>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  )
}
