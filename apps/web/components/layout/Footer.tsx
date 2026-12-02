'use client'
import Link from 'next/link'
import { Mail, ShieldCheck } from 'lucide-react'
import Wordmark from '@/components/ui/Wordmark'

const COLUMNS: { title: string; links: { label: string; href: string }[] }[] = [
  {
    title: 'Marketplace',
    links: [
      { label: 'Browse datasets', href: '/browse' },
      { label: 'Dataset requests', href: '/requests' },
      { label: 'Free quality report', href: '/report' },
      { label: 'How verification works', href: '/trust' },
      { label: 'Pricing', href: '/pricing' },
    ],
  },
  {
    title: 'Company',
    links: [
      { label: 'About us', href: '/about' },
      { label: 'Contact', href: '/contact' },
    ],
  },
  {
    title: 'Get started',
    links: [
      { label: 'Create an account', href: '/auth/register' },
      { label: 'Sign in', href: '/auth/login' },
      { label: 'Sell your data', href: '/sell' },
    ],
  },
  {
    title: 'Legal',
    links: [
      { label: 'Mentions légales', href: '/legal/mentions-legales' },
      { label: 'Confidentialité', href: '/legal/confidentialite' },
      { label: 'CGU et CGV', href: '/legal/cgu' },
    ],
  },
]

export default function Footer() {
  return (
    <footer style={{ borderTop: '1px solid var(--border)', background: 'var(--bg-secondary)' }}>
      <div className="max-w-6xl mx-auto px-6 pt-14 pb-8">
        <div className="grid gap-10 md:grid-cols-[1.4fr_1fr_1fr_1fr_1fr] mb-12">
          {/* Brand */}
          <div>
            <Link href="/"><Wordmark size="sm" /></Link>
            <p className="text-sm font-dm leading-relaxed mt-4 max-w-xs" style={{ color: 'var(--text-secondary)' }}>
              The RGPD-compliant marketplace for verified datasets. Quality-scored,
              PII-scanned, escrow-protected.
            </p>
            <p className="flex items-center gap-1.5 text-xs font-dm mt-4" style={{ color: 'var(--text-muted)' }}>
              <ShieldCheck size={13} style={{ color: '#7BC79E' }} /> Every dataset verified before it goes live
            </p>
          </div>

          {/* Link columns */}
          {COLUMNS.map((col) => (
            <div key={col.title}>
              <h4 className="font-syne font-bold text-sm text-white mb-4">{col.title}</h4>
              <ul className="space-y-2.5">
                {col.links.map((l) => (
                  <li key={l.href + l.label}>
                    <Link href={l.href} className="text-sm font-dm transition-colors hover:text-white"
                      style={{ color: 'var(--text-secondary)' }}>
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* Bottom bar */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-6" style={{ borderTop: '1px solid var(--border)' }}>
          <p className="text-xs font-dm" style={{ color: 'var(--text-muted)' }}>
            © 2026 datrust · Made in the EU · <span className="accent-text">Data, verified.</span>
          </p>
          <a href="mailto:rona.nasro@datrust.fr" className="flex items-center gap-1.5 text-xs font-dm transition-colors hover:text-white"
            style={{ color: 'var(--text-muted)' }}>
            <Mail size={12} /> rona.nasro@datrust.fr
          </a>
        </div>
      </div>
    </footer>
  )
}
