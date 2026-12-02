'use client'
import { useState, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { CloudUpload, FileText, X, ShieldCheck, Loader2, AlertCircle, Lock } from 'lucide-react'
import Navbar from '@/components/layout/Navbar'
import { reportApi, getApiError } from '@/lib/services'

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/

export default function FreeReportPage() {
  const router = useRouter()
  const [file, setFile] = useState<File | null>(null)
  const [email, setEmail] = useState('')
  const [dragging, setDragging] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const emailValid = EMAIL_RE.test(email)

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setDragging(false)
    const f = e.dataTransfer.files[0]
    if (f) setFile(f)
  }

  const handleSubmit = async () => {
    if (!file || !emailValid) return
    setSubmitting(true)
    setError(null)
    try {
      const report = await reportApi.create(file, email.trim().toLowerCase())
      router.push(`/report/${report.token}`)
    } catch (err) {
      setError(getApiError(err))
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen" style={{ background: 'var(--bg-primary)' }}>
      <Navbar />

      <main className="max-w-2xl mx-auto px-6 pt-32 pb-20">
        {/* Hero */}
        <div className="text-center mb-10">
          <span className="badge badge-blue mb-4"><ShieldCheck size={12} /> Free · No account needed</span>
          <h1 className="font-syne font-bold text-3xl sm:text-4xl text-white mb-3">
            Get a free RGPD audit of your dataset in 2 minutes
          </h1>
          <p className="text-base" style={{ color: 'var(--text-secondary)' }}>
            Upload a file and receive a datrust quality score + PII/RGPD scan. Your file is
            analysed in memory and <strong>deleted immediately after processing</strong> — we keep only the report.
          </p>
        </div>

        {/* Upload zone */}
        <div className="space-y-5">
          <div
            className="border-2 border-dashed rounded-2xl p-10 text-center transition-all cursor-pointer"
            style={{
              borderColor: dragging ? 'var(--accent-blue)' : 'var(--border)',
              background: dragging ? 'rgba(79,110,247,0.05)' : 'var(--bg-card)',
            }}
            onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
            onClick={() => fileRef.current?.click()}>
            <input ref={fileRef} type="file" className="hidden"
              accept=".csv,.json,.parquet,.xlsx,.xls,.zip"
              onChange={(e) => e.target.files?.[0] && setFile(e.target.files[0])} />
            {file ? (
              <div>
                <div className="w-14 h-14 rounded-xl flex items-center justify-center mx-auto mb-4" style={{ background: 'rgba(16,185,129,0.15)' }}>
                  <FileText size={24} style={{ color: '#10B981' }} />
                </div>
                <p className="font-syne font-semibold text-white mb-1">{file.name}</p>
                <p className="text-sm font-mono" style={{ color: 'var(--text-secondary)' }}>{(file.size / 1024 / 1024).toFixed(2)} MB</p>
                <button onClick={(e) => { e.stopPropagation(); setFile(null) }}
                  className="mt-3 text-xs flex items-center gap-1 mx-auto" style={{ color: 'var(--danger)' }}>
                  <X size={12} /> Remove
                </button>
              </div>
            ) : (
              <div>
                <div className="w-14 h-14 rounded-xl flex items-center justify-center mx-auto mb-4" style={{ background: 'rgba(79,110,247,0.1)' }}>
                  <CloudUpload size={24} style={{ color: 'var(--accent-blue)' }} />
                </div>
                <p className="font-syne font-semibold text-white mb-2">Drop your dataset here</p>
                <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>CSV, JSON, Parquet, Excel, ZIP · up to 100 MB</p>
              </div>
            )}
          </div>

          <div>
            <label className="block text-sm font-dm font-medium text-white mb-2">Email — where we send your report</label>
            <input className="input" type="email" placeholder="name@company.com"
              value={email} onChange={(e) => setEmail(e.target.value)} />
            <p className="text-xs mt-2 flex items-center gap-1.5" style={{ color: 'var(--text-muted)' }}>
              <Lock size={11} /> Double opt-in · one-click unsubscribe · we never sell your data.
            </p>
          </div>

          {error && (
            <div className="flex items-center gap-2 p-3 rounded-xl text-sm font-dm"
              style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.2)', color: '#FCA5A5' }}>
              <AlertCircle size={15} className="flex-shrink-0" /> {error}
            </div>
          )}

          <button disabled={!file || !emailValid || submitting} onClick={handleSubmit}
            className="btn-primary w-full justify-center py-3.5 text-base disabled:opacity-40 disabled:cursor-not-allowed">
            {submitting
              ? <><Loader2 size={18} className="animate-spin" /> Analysing your dataset…</>
              : <><ShieldCheck size={18} /> Get my free report</>}
          </button>
        </div>
      </main>
    </div>
  )
}
