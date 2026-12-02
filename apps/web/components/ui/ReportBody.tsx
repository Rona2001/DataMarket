'use client'
import { ReactNode } from 'react'
import { ShieldAlert, CheckCircle2, AlertTriangle } from 'lucide-react'
import { PiiReport, VerificationDimension } from '@/lib/services'

interface QualityStep {
  score: number
  label: string
  dimensions: Record<string, VerificationDimension>
  recommendations: string[]
}

interface Props {
  score: number | null
  badge: ReactNode
  qualityLabel?: string
  note?: string | null
  quality?: QualityStep
  pii?: PiiReport
}

const DIMENSION_LABELS: Record<string, string> = {
  completeness: 'Completeness',
  consistency: 'Consistency',
  schema_quality: 'Schema quality',
  size_adequacy: 'Size adequacy',
  gdpr_readiness: 'GDPR readiness',
}

const RISK_COLOR: Record<string, string> = {
  none: '#10B981',
  low: '#F59E0B',
  medium: '#F59E0B',
  high: '#EF4444',
}

export function scoreColor(score: number) {
  return score >= 80 ? '#10B981' : score >= 60 ? '#F59E0B' : '#EF4444'
}

export default function ReportBody({ score, badge, qualityLabel, note, quality, pii }: Props) {
  return (
    <div className="space-y-6">
      {/* Verdict + score */}
      <div className="flex items-center gap-4">
        <div className="relative flex items-center justify-center w-20 h-20 rounded-full shrink-0"
          style={{ background: `conic-gradient(${scoreColor(score ?? 0)} ${(score ?? 0) * 3.6}deg, var(--border) 0deg)` }}>
          <div className="flex flex-col items-center justify-center w-16 h-16 rounded-full" style={{ background: 'var(--bg-secondary)' }}>
            <span className="font-syne font-bold text-xl" style={{ color: scoreColor(score ?? 0) }}>{score ?? '—'}</span>
            <span className="text-[9px]" style={{ color: 'var(--text-muted)' }}>/ 100</span>
          </div>
        </div>
        <div className="min-w-0">
          {badge}
          {qualityLabel && (
            <p className="text-sm font-dm mt-2 capitalize" style={{ color: 'var(--text-secondary)' }}>
              {qualityLabel.replace('_', ' ')}
            </p>
          )}
          {note && <p className="text-sm mt-1.5" style={{ color: 'var(--danger)' }}>{note}</p>}
        </div>
      </div>

      {/* Dimension breakdown */}
      {quality?.dimensions && (
        <div>
          <h3 className="font-syne font-semibold text-white text-sm mb-3">Quality breakdown</h3>
          <div className="space-y-2.5">
            {Object.entries(quality.dimensions).map(([key, dim]) => (
              <div key={key}>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-dm" style={{ color: 'var(--text-secondary)' }}>
                    {DIMENSION_LABELS[key] ?? key}
                  </span>
                  <span className="text-xs font-mono font-semibold" style={{ color: scoreColor(dim.score) }}>
                    {dim.score}
                  </span>
                </div>
                <div className="h-1.5 rounded-full overflow-hidden" style={{ background: 'var(--border)' }}>
                  <div className="h-full rounded-full transition-all duration-500"
                    style={{ width: `${dim.score}%`, background: scoreColor(dim.score) }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* PII scan */}
      {pii && (
        <div>
          <h3 className="font-syne font-semibold text-white text-sm mb-3">PII / RGPD scan</h3>
          <div className="rounded-xl p-4" style={{ background: 'var(--bg-primary)', border: '1px solid var(--border)' }}>
            <div className="flex items-center gap-2 mb-2">
              {pii.risk_level === 'none'
                ? <CheckCircle2 size={15} style={{ color: '#10B981' }} />
                : <ShieldAlert size={15} style={{ color: RISK_COLOR[pii.risk_level] }} />}
              <span className="text-sm font-dm font-medium capitalize" style={{ color: RISK_COLOR[pii.risk_level] }}>
                {pii.risk_level === 'none' ? 'No PII detected' : `${pii.risk_level} risk`}
              </span>
            </div>
            <p className="text-xs mb-3" style={{ color: 'var(--text-secondary)' }}>{pii.summary}</p>
            {pii.flagged_columns?.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {pii.flagged_columns.map((fc) => (
                  <span key={fc.column} className="badge" style={{
                    background: 'rgba(239,68,68,0.1)', color: RISK_COLOR[fc.risk_level],
                    fontFamily: 'var(--font-mono, monospace)', fontSize: '10px',
                  }}>
                    {fc.column} · {fc.pii_types.join(', ')}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Recommendations */}
      {quality?.recommendations && quality.recommendations.length > 0 && (
        <div>
          <h3 className="font-syne font-semibold text-white text-sm mb-3">Recommendations</h3>
          <ul className="space-y-2">
            {quality.recommendations.map((rec, i) => (
              <li key={i} className="flex items-start gap-2 text-xs" style={{ color: 'var(--text-secondary)' }}>
                <AlertTriangle size={13} className="mt-0.5 shrink-0" style={{ color: '#F59E0B' }} />
                <span>{rec}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
