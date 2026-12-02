'use client'
import { useState } from 'react'
import { Copy, Check } from 'lucide-react'
import { API_BASE } from '@/lib/api'

interface Props {
  datasetId: string
  datasetTitle?: string
}

/** Embeddable verification badge + copyable snippets (spec §15). */
export default function EmbedBadge({ datasetId, datasetTitle }: Props) {
  const badgeUrl = `${API_BASE}/api/v1/badge/${datasetId}.svg`
  const origin = typeof window !== 'undefined' ? window.location.origin : ''
  const verifyUrl = `${origin}/verify/${datasetId}`
  const alt = `Verified on datrust${datasetTitle ? ` — ${datasetTitle}` : ''}`

  const snippets: { label: string; code: string }[] = [
    { label: 'Markdown', code: `[![${alt}](${badgeUrl})](${verifyUrl})` },
    { label: 'HTML', code: `<a href="${verifyUrl}"><img src="${badgeUrl}" alt="${alt}"></a>` },
    { label: 'Image URL', code: badgeUrl },
  ]

  const [copied, setCopied] = useState<string | null>(null)
  const copy = async (label: string, code: string) => {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(label)
      setTimeout(() => setCopied((c) => (c === label ? null : c)), 1500)
    } catch { /* clipboard unavailable */ }
  }

  return (
    <div>
      <h3 className="font-syne font-semibold text-white text-sm mb-3">Share &amp; embed</h3>
      <p className="text-xs mb-3" style={{ color: 'var(--text-secondary)' }}>
        Add this badge to your HAL, Zenodo, GitHub or lab page. It updates automatically and links back to your verification.
      </p>

      {/* Live preview */}
      <div className="rounded-xl p-4 mb-4 flex items-center justify-center" style={{ background: 'var(--bg-primary)', border: '1px solid var(--border)' }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={badgeUrl} alt={alt} height={22} />
      </div>

      <div className="space-y-2">
        {snippets.map(({ label, code }) => (
          <div key={label}>
            <p className="text-[11px] font-dm mb-1" style={{ color: 'var(--text-muted)' }}>{label}</p>
            <div className="flex items-stretch gap-2">
              <code className="flex-1 min-w-0 truncate px-3 py-2 rounded-lg text-xs font-mono"
                style={{ background: 'var(--bg-primary)', border: '1px solid var(--border)', color: 'var(--text-secondary)' }}>
                {code}
              </code>
              <button onClick={() => copy(label, code)}
                className="px-3 rounded-lg flex items-center gap-1.5 text-xs font-dm transition-colors"
                style={{ background: 'rgba(79,110,247,0.12)', color: 'var(--accent-blue)' }}>
                {copied === label ? <><Check size={13} /> Copied</> : <><Copy size={13} /> Copy</>}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
