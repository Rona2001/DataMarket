'use client'
import Link from 'next/link'
import { Star, Download } from 'lucide-react'
import DatasetBadges from '@/components/ui/DatasetBadges'
import { qualityColor as gradeColor, qualityGrade } from '@/lib/quality'

interface DatasetCardProps {
  id: string
  title: string
  category: string
  format: string
  seller: string
  rows: string
  columns: number
  size: string
  quality: number
  price: number
  rating: number
  sales: number
  verified?: boolean
  premium?: boolean
  piiRiskLevel?: string | null
  licenseType?: string | null
  status?: string
}

export default function DatasetCard({
  id, title, category, format, seller, rows, columns, size,
  quality, price, rating, sales, premium = false,
  piiRiskLevel, licenseType, status,
}: DatasetCardProps) {
  const qualityColor = gradeColor(quality)
  const hasQuality = quality > 0
  const hasTrustRow = !!licenseType || !!piiRiskLevel

  return (
    <Link href={`/dataset/${id}`} className="card-light group block cursor-pointer flex flex-col" style={{ padding: '22px' }}>
      {/* Title — top of the card, the anchor */}
      <h3 className="font-syne font-bold text-lg leading-snug mb-2 line-clamp-2" style={{ color: 'var(--text-primary)' }}>
        {title}
      </h3>

      {/* Seller — quiet, single line */}
      <div className="flex items-center gap-2 mb-4">
        <div className="w-5 h-5 rounded-full flex items-center justify-center font-bold text-white shrink-0"
          style={{ background: 'linear-gradient(135deg, #7F77DD, #5D52C9)', fontSize: '9px' }}>
          {seller[0]}
        </div>
        <span className="text-xs font-dm" style={{ color: 'var(--text-muted)' }}>by {seller}</span>
      </div>

      {/* Dataset shape — secondary meta, muted */}
      <div className="flex items-center gap-2 text-xs font-mono mb-4" style={{ color: 'var(--text-muted)' }}>
        <span>{rows} rows</span><span>·</span><span>{columns} cols</span><span>·</span><span>{size}</span>
      </div>

      {/* Usage / licence */}
      {hasTrustRow && (
        <div className="flex flex-wrap gap-1.5 mb-2">
          <DatasetBadges piiRiskLevel={piiRiskLevel} licenseType={licenseType} status={status} size={10} />
        </div>
      )}

      {/* Category + format — plain text, under the usage (not pills) */}
      <div className="text-xs font-dm uppercase tracking-wide mb-4" style={{ color: 'var(--text-muted)' }}>
        {[premium ? 'Premium' : null, category, format].filter(Boolean).join(' · ')}
      </div>

      {/* Quality — only when there is actually a score */}
      {hasQuality && (
        <div className="mb-5">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-xs font-dm" style={{ color: 'var(--text-muted)' }}>Quality</span>
            <span className="text-xs font-mono font-semibold" style={{ color: qualityColor }}>
              Grade {qualityGrade(quality)} · {quality}/100
            </span>
          </div>
          <div className="h-1.5 rounded-full overflow-hidden" style={{ background: 'var(--border)' }}>
            <div className="h-full rounded-full" style={{ width: `${quality}%`, background: qualityColor }} />
          </div>
        </div>
      )}

      {/* Price zone — divided off so it reads as the second focal point */}
      <div className="flex items-center justify-between mt-auto pt-4"
        style={{ borderTop: '1px solid var(--border)' }}>
        <div className="flex items-baseline gap-1">
          <span className="font-syne font-extrabold text-2xl" style={{ color: 'var(--accent-blue)' }}>
            {price === 0 ? 'Free' : `€${price}`}
          </span>
          {price > 0 && <span className="text-xs" style={{ color: 'var(--text-muted)' }}>/dataset</span>}
        </div>
        <div className="flex items-center gap-3 text-xs font-mono" style={{ color: 'var(--text-muted)' }}>
          <span className="flex items-center gap-1"><Star size={12} className="fill-current" style={{ color: '#F5A623' }} /> {rating}</span>
          <span className="flex items-center gap-1"><Download size={12} /> {sales}</span>
        </div>
      </div>
    </Link>
  )
}
