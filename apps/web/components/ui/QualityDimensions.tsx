import { CheckCircle2, Layers, Ruler, ShieldCheck, Table2 } from 'lucide-react'

/* The five dimensions the verification pipeline actually scores.
   Kept in sync with datamarket/app/verification/quality_scorer.py (WEIGHTS). */
const DIMENSIONS = [
  {
    icon: CheckCircle2,
    name: 'Completeness',
    weight: 30,
    body: 'How many values are actually there. Every column is measured for missing values, so a dataset that looks full but is 40 % empty cannot hide it.',
  },
  {
    icon: Layers,
    name: 'Consistency',
    weight: 20,
    body: 'Duplicate rows and columns that mix types, like numbers stored as text. These are the errors that break a pipeline three weeks after you buy.',
  },
  {
    icon: Table2,
    name: 'Schema quality',
    weight: 20,
    body: 'Whether columns are named and documented well enough to be usable by someone who did not build the file.',
  },
  {
    icon: Ruler,
    name: 'Size adequacy',
    weight: 15,
    body: 'Whether there are enough rows for the dataset to be worth anything for analysis or training.',
  },
  {
    icon: ShieldCheck,
    name: 'RGPD readiness',
    weight: 15,
    body: 'Result of the automatic personal data scan. If the scan finds personal data the dataset is rejected outright and cannot be listed, whatever the seller declared.',
  },
]

const GRADES = [
  { range: '80 to 100', label: 'Verified', color: '#7BC79E' },
  { range: '60 to 79', label: 'Reviewed', color: '#F5A623' },
  { range: 'Below 60', label: 'Needs improvement', color: '#FF8A80' },
]

export default function QualityDimensions() {
  return (
    <div>
      <div className="grid sm:grid-cols-2 gap-4 mb-6">
        {DIMENSIONS.map(({ icon: Icon, name, weight, body }) => (
          <div key={name} className="card">
            <div className="flex items-center gap-2.5 mb-2">
              <div className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                style={{ background: 'rgba(127,119,221,0.14)' }}>
                <Icon size={15} style={{ color: 'var(--accent-blue)' }} />
              </div>
              <h3 className="font-syne font-semibold text-white text-sm flex-1">{name}</h3>
              <span className="badge badge-violet font-mono">{weight} %</span>
            </div>
            <p className="text-sm font-dm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>{body}</p>
          </div>
        ))}
      </div>

      <div className="card">
        <p className="text-sm font-dm mb-3" style={{ color: 'var(--text-secondary)' }}>
          The five scores are combined into a single number from 0 to 100, which sets the label shown on the listing:
        </p>
        <div className="flex flex-wrap gap-3">
          {GRADES.map((g) => (
            <div key={g.label} className="flex items-center gap-2 px-3 py-2 rounded-xl"
              style={{ background: 'var(--bg-primary)', border: '1px solid var(--border)' }}>
              <span className="w-2 h-2 rounded-full" style={{ background: g.color }} />
              <span className="font-mono text-xs" style={{ color: 'var(--text-muted)' }}>{g.range}</span>
              <span className="font-dm font-semibold text-sm" style={{ color: g.color }}>{g.label}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
