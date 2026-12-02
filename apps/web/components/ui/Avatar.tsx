'use client'
import { useEffect, useState } from 'react'

/**
 * Profile picture with graceful fallback.
 * Tries the user's uploaded photo first (avatar_url is derived by convention
 * server-side and may 404 for users who never uploaded one); on error it
 * falls back to clean brand-gradient initials — the classic SaaS pattern.
 */

const GRADIENTS = [
  'linear-gradient(135deg, #7F77DD, #5D52C9)',
  'linear-gradient(135deg, #F5A623, #E28413)',
  'linear-gradient(135deg, #9B7BFF, #6C4FE0)',
  'linear-gradient(135deg, #5D52C9, #3E3690)',
  'linear-gradient(135deg, #E2789F, #C24A77)',
  'linear-gradient(135deg, #4F9DF5, #2E6FC4)',
]

export function initialsOf(name?: string | null): string {
  if (!name) return '?'
  const parts = name.trim().split(/\s+/)
  const first = parts[0]?.[0] ?? ''
  const last = parts.length > 1 ? parts[parts.length - 1][0] : ''
  return (first + last).toUpperCase() || '?'
}

function gradientFor(seed?: string | null): string {
  if (!seed) return GRADIENTS[0]
  let h = 0
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0
  return GRADIENTS[h % GRADIENTS.length]
}

export default function Avatar({
  name,
  src,
  size = 40,
  rounded = 'rounded-full',
  className = '',
  version,
}: {
  name?: string | null
  src?: string | null
  size?: number
  rounded?: string
  className?: string
  /** bump to force-refresh after an upload (cache-buster) */
  version?: number
}) {
  const [broken, setBroken] = useState(false)
  useEffect(() => { setBroken(false) }, [src, version])

  const url = src && version ? `${src}${src.includes('?') ? '&' : '?'}v=${version}` : src

  if (url && !broken) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={url} alt={name ?? 'Profile picture'} onError={() => setBroken(true)}
        className={`${rounded} object-cover flex-shrink-0 ${className}`}
        style={{ width: size, height: size }} />
    )
  }

  return (
    <div aria-hidden className={`${rounded} flex items-center justify-center flex-shrink-0 select-none ${className}`}
      style={{ width: size, height: size, background: gradientFor(name) }}>
      <span className="font-syne font-bold text-white" style={{ fontSize: Math.max(11, size * 0.38) }}>
        {initialsOf(name)}
      </span>
    </div>
  )
}
