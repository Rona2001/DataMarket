import Link from 'next/link'
import Navbar from '@/components/layout/Navbar'
import Footer from '@/components/layout/Footer'

/* Shared shell for the legal pages (mentions légales, confidentialité, CGU/CGV).
   Server component: each legal page exports its own metadata. */

export function LegalSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mb-9">
      <h2 className="font-syne font-bold text-white text-lg mb-3">{title}</h2>
      <div className="space-y-3 text-sm font-dm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
        {children}
      </div>
    </section>
  )
}

/* Marks a value that still has to be filled in with real company data.
   Deliberately loud so it can never ship unnoticed. */
export function Todo({ children }: { children: React.ReactNode }) {
  return (
    <span className="font-mono text-xs px-1.5 py-0.5 rounded"
      style={{ background: 'rgba(245,166,35,0.16)', color: 'var(--accent-amber)', border: '1px solid rgba(245,166,35,0.35)' }}>
      {children}
    </span>
  )
}

export default function LegalShell({
  title, intro, updated, children,
}: {
  title: string
  intro: string
  updated: string
  children: React.ReactNode
}) {
  const tabs = [
    { label: 'Mentions légales', href: '/legal/mentions-legales' },
    { label: 'Confidentialité', href: '/legal/confidentialite' },
    { label: 'CGU et CGV', href: '/legal/cgu' },
  ]

  return (
    <div className="min-h-screen flex flex-col" style={{ background: 'var(--bg-primary)' }}>
      <Navbar />
      <main className="pt-[72px] flex-1">
        <div className="max-w-3xl mx-auto px-6 py-12">
          <h1 className="font-syne font-bold text-3xl text-white mb-3">{title}</h1>
          <p className="text-sm font-dm leading-relaxed mb-2" style={{ color: 'var(--text-secondary)' }}>{intro}</p>
          <p className="text-xs font-dm mb-8" style={{ color: 'var(--text-muted)' }}>Dernière mise à jour : {updated}</p>

          <div className="flex flex-wrap items-center gap-1 mb-10 p-1 rounded-xl w-fit"
            style={{ background: 'var(--bg-card)', border: '1px solid var(--border)' }}>
            {tabs.map((t) => (
              <Link key={t.href} href={t.href}
                className="px-3.5 py-2 rounded-lg text-sm font-dm font-medium transition-colors hover:text-white"
                style={{ color: 'var(--text-secondary)' }}>
                {t.label}
              </Link>
            ))}
          </div>

          {children}

          <div className="mt-12 pt-6 text-sm font-dm" style={{ borderTop: '1px solid var(--border)', color: 'var(--text-muted)' }}>
            Une question sur ce document ? Écrivez-nous à{' '}
            <a href="mailto:rona.nasro@datrust.fr" className="accent-text hover:underline">rona.nasro@datrust.fr</a>.
          </div>
        </div>
      </main>
      <Footer />
    </div>
  )
}
