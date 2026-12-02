'use client'
import { ShieldCheck, ShieldAlert, FileText } from 'lucide-react'
import { isRgpdClean, licenceLabel } from '@/lib/quality'

interface Props {
  piiRiskLevel?: string | null
  licenseType?: string | null
  status?: string
  showLicence?: boolean
  size?: number
}

/**
 * Trust badges derived automatically from the verification output + declared
 * licence (spec §5). Sellers cannot self-assign these — the RGPD badge only
 * appears when the PII scan actually passed on a verified dataset.
 */
export default function DatasetBadges({
  piiRiskLevel,
  licenseType,
  status,
  showLicence = true,
  size = 11,
}: Props) {
  const clean = isRgpdClean(piiRiskLevel, status)
  const piiDetected = piiRiskLevel === 'medium' || piiRiskLevel === 'high'
  const licence = showLicence ? licenceLabel(licenseType) : null

  return (
    <>
      {clean ? (
        <span className="badge badge-green"><ShieldCheck size={size} /> RGPD clean</span>
      ) : piiRiskLevel === 'low' ? (
        <span className="badge badge-green"><ShieldCheck size={size} /> Low PII risk</span>
      ) : piiDetected ? (
        <span className="badge badge-amber"><ShieldAlert size={size} /> PII detected</span>
      ) : null}

      {licence && (
        <span className="badge badge-violet"><FileText size={size} /> {licence}</span>
      )}
    </>
  )
}
