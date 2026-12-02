'use client'
import { useEffect, useMemo, useState } from 'react'
import { Table2, ArrowUp, ArrowDown, Loader2, Eye, Lock } from 'lucide-react'
import { DatasetPreview } from '@/lib/services'

interface Props {
  previewUrl?: string | null
  sampleUrl?: string | null
}

function dtypeLabel(dtype: string): string {
  const t = dtype.toLowerCase()
  if (t.includes('int')) return 'integer'
  if (t.includes('float')) return 'number'
  if (t.includes('bool')) return 'boolean'
  if (t.includes('date') || t.includes('time')) return 'datetime'
  return 'text'
}

function nullColor(pct: number): string {
  return pct === 0 ? '#10B981' : pct <= 20 ? '#F59E0B' : '#EF4444'
}

export default function SamplePreview({ previewUrl, sampleUrl }: Props) {
  const [data, setData] = useState<DatasetPreview | null>(null)
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  const [sortCol, setSortCol] = useState<string | null>(null)
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc')

  useEffect(() => {
    if (!previewUrl) { setLoading(false); setFailed(true); return }
    let cancelled = false
    setLoading(true)
    setFailed(false)
    fetch(previewUrl)
      .then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json() })
      .then((json: DatasetPreview) => { if (!cancelled) setData(json) })
      .catch(() => { if (!cancelled) setFailed(true) })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [previewUrl])

  const toggleSort = (col: string) => {
    if (sortCol === col) setSortDir(sortDir === 'asc' ? 'desc' : 'asc')
    else { setSortCol(col); setSortDir('asc') }
  }

  const sortedRows = useMemo(() => {
    if (!data) return []
    if (!sortCol) return data.rows
    const rows = [...data.rows]
    rows.sort((a, b) => {
      const av = a[sortCol], bv = b[sortCol]
      if (av == null) return 1
      if (bv == null) return -1
      if (av < bv) return sortDir === 'asc' ? -1 : 1
      if (av > bv) return sortDir === 'asc' ? 1 : -1
      return 0
    })
    return rows
  }, [data, sortCol, sortDir])

  return (
    <div className="card-light">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-syne font-semibold flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
          <Table2 size={16} style={{ color: 'var(--accent-blue)' }} /> Sample Preview
        </h3>
        {data && (
          <span className="text-xs font-mono" style={{ color: 'var(--text-muted)' }}>
            {data.num_rows.toLocaleString()} rows · {data.num_columns} cols
          </span>
        )}
      </div>

      {loading ? (
        <div className="flex justify-center py-10">
          <Loader2 size={24} className="animate-spin" style={{ color: 'var(--accent-blue)' }} />
        </div>
      ) : failed || !data ? (
        <div className="text-center py-8">
          <Eye size={22} className="mx-auto mb-2" style={{ color: 'var(--text-muted)' }} />
          <p className="text-sm mb-3" style={{ color: 'var(--text-secondary)' }}>
            No structured preview available for this dataset.
          </p>
          {sampleUrl && (
            <a href={sampleUrl} target="_blank" rel="noopener" className="btn-secondary text-sm inline-flex">
              <Eye size={14} /> Open CSV sample
            </a>
          )}
        </div>
      ) : (
        <>
          <div className="overflow-x-auto rounded-xl" style={{ border: '1px solid var(--border)' }}>
            <table className="w-full text-sm">
              <thead>
                <tr style={{ background: 'rgba(20,19,42,0.04)' }}>
                  {data.columns.map((col) => (
                    <th key={col.name} className="text-left px-3 py-2.5 whitespace-nowrap cursor-pointer hover:bg-black/[0.03] transition-colors"
                      onClick={() => toggleSort(col.name)}>
                      <div className="flex items-center gap-1.5">
                        <span className="font-dm font-semibold" style={{ color: 'var(--text-primary)' }}>{col.name}</span>
                        {sortCol === col.name && (sortDir === 'asc' ? <ArrowUp size={11} /> : <ArrowDown size={11} />)}
                      </div>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded" style={{ background: 'rgba(93,82,201,0.10)', color: 'var(--accent-blue)' }}>
                          {dtypeLabel(col.dtype)}
                        </span>
                        <span className="text-[10px] font-mono" style={{ color: nullColor(col.null_pct) }} title="null rate">
                          {col.null_pct}% null
                        </span>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {sortedRows.map((row, i) => (
                  <tr key={i} style={{ borderTop: '1px solid var(--border)' }} className="hover:bg-black/[0.02] transition-colors">
                    {data.columns.map((col) => {
                      const v = row[col.name]
                      return (
                        <td key={col.name} className="px-3 py-2 whitespace-nowrap font-mono text-xs"
                          style={{ color: v == null ? 'var(--text-muted)' : 'var(--text-secondary)' }}>
                          {v == null ? '∅' : String(v)}
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p className="text-xs mt-3 flex items-center gap-1.5" style={{ color: 'var(--text-muted)' }}>
            <Lock size={11} />
            Showing {data.preview_rows} of {data.num_rows.toLocaleString()} rows.
            {data.truncated && ' Preview is truncated by design — the full dataset is delivered after purchase.'}
          </p>
        </>
      )}
    </div>
  )
}
