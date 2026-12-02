// Quality score + licence presentation helpers (spec §5).
// Single source of truth so cards, detail pages and reports stay consistent.

export function qualityColor(score: number): string {
  return score >= 80 ? '#10B981' : score >= 60 ? '#F59E0B' : '#EF4444'
}

export function qualityGrade(score: number): string {
  if (score >= 90) return 'A'
  if (score >= 80) return 'B'
  if (score >= 70) return 'C'
  if (score >= 60) return 'D'
  return 'E'
}

/**
 * Plain-language licence tag from the stored license_type.
 * Returns null when no licence is declared.
 */
export function licenceLabel(licenseType?: string | null): string | null {
  if (!licenseType) return null
  const t = licenseType.toLowerCase()
  if (t.includes('commerc')) return 'Usage commercial'
  if (t.includes('research') || t.includes('academic') || t.includes('acad')) return 'Académique uniquement'
  if (t.includes('personal') || t.includes('personnel')) return 'Usage personnel'
  if (t.includes('cc0') || t.includes('public domain') || t.includes('domaine public')) return 'Domaine public'
  if (t.includes('attribution') || t.includes('cc by') || t.includes('cc-by')) return 'Attribution requise'
  return licenseType
}

/**
 * Whether we can legitimately claim the dataset is RGPD-clean: the PII scan
 * must have passed AND the dataset must have been verified. Never derived
 * from seller declarations.
 */
export function isRgpdClean(piiRiskLevel?: string | null, status?: string): boolean {
  const verified = status === 'verified' || status === 'published'
  return verified && piiRiskLevel === 'none'
}
