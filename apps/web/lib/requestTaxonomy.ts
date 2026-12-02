// Survey taxonomy for the Dataset Request Board (spec §10).
// Values MUST match app/schemas/request.py on the backend.

export const CATEGORIES = [
  'Finance', 'Healthcare', 'E-Commerce', 'Climate', 'Transport',
  'Social', 'Government', 'Real Estate', 'Environment', 'NLP', 'Other',
]

export const DATA_TYPES: { value: string; label: string }[] = [
  { value: 'tabular', label: 'Tabular (CSV / Parquet)' },
  { value: 'text_corpus', label: 'Text corpus' },
  { value: 'images', label: 'Images' },
  { value: 'time_series', label: 'Time series' },
  { value: 'geospatial', label: 'Geospatial' },
  { value: 'other', label: 'Other' },
]

export const VOLUMES: { value: string; label: string }[] = [
  { value: '<10k', label: 'Under 10k rows' },
  { value: '10k-1M', label: '10k – 1M rows' },
  { value: '>1M', label: 'Over 1M rows' },
]

export const INTENDED_USES: { value: string; label: string }[] = [
  { value: 'academic', label: 'Academic research' },
  { value: 'prototyping', label: 'Prototyping' },
  { value: 'commercial', label: 'Commercial production' },
]

export const RGPD_CONSTRAINTS: { value: string; label: string }[] = [
  { value: 'fully_anonymised', label: 'Must be fully anonymised' },
  { value: 'pseudonymised_ok', label: 'Pseudonymised is acceptable' },
  { value: 'no_personal_data', label: 'No personal data involved' },
]

export const BUDGET_RANGES: { value: string; label: string }[] = [
  { value: '0-50', label: '€0 – €50' },
  { value: '50-300', label: '€50 – €300' },
  { value: '300-2000', label: '€300 – €2,000' },
  { value: '2000+', label: '€2,000+' },
]

function labelFor(list: { value: string; label: string }[], value?: string | null): string | null {
  if (!value) return null
  return list.find((o) => o.value === value)?.label ?? value
}

export const dataTypeLabel = (v?: string | null) => labelFor(DATA_TYPES, v)
export const volumeLabel = (v?: string | null) => labelFor(VOLUMES, v)
export const useLabel = (v?: string | null) => labelFor(INTENDED_USES, v)
export const rgpdLabel = (v?: string | null) => labelFor(RGPD_CONSTRAINTS, v)
export const budgetLabel = (v?: string | null) => labelFor(BUDGET_RANGES, v)
