'use client'
import { useState, useRef } from 'react'
import {
  Upload, FileText, Check, ChevronRight, X, CloudUpload,
  AlertCircle, Send, Loader2, DollarSign
} from 'lucide-react'
import Navbar from '@/components/layout/Navbar'
import { datasetApi, getApiError } from '@/lib/services'
import { useAuth } from '@/context/AuthContext'
import { useRouter } from 'next/navigation'

const STEPS = ['Upload File', 'Metadata', 'Pricing', 'Review & Submit']
const CATEGORIES = ['Finance', 'Healthcare', 'E-Commerce', 'Climate', 'Transport', 'Social', 'Government', 'Real Estate', 'Environment', 'Other']

export default function UploadPage() {
  const { user } = useAuth()
  const router = useRouter()
  const [step, setStep] = useState(0)
  const [file, setFile] = useState<File | null>(null)
  const [dragging, setDragging] = useState(false)
  const [tags, setTags] = useState<string[]>([])
  const [tagInput, setTagInput] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [submittedId, setSubmittedId] = useState<string | null>(null)
  const [form, setForm] = useState({
    title: '', category: '', description: '', origin: '', gdprChecked: false,
    price: '', license: 'commercial', freeAccess: false,
  })
  const fileRef = useRef<HTMLInputElement>(null)

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setDragging(false)
    const f = e.dataTransfer.files[0]
    if (f) setFile(f)
  }

  const addTag = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && tagInput.trim()) {
      setTags([...tags, tagInput.trim()])
      setTagInput('')
    }
  }

  const handleSubmit = async () => {
    if (!file) return
    setSubmitting(true)
    setSubmitError(null)
    try {
      const ds = await datasetApi.upload(file, {
        title: form.title,
        description: form.description,
        category: form.category,
        price: form.freeAccess ? 0 : parseFloat(form.price) || 0,
        tags,
        data_origin: form.origin,
        license_type: form.license,
      })
      setSubmittedId(ds.id)
    } catch (err) {
      setSubmitError(getApiError(err))
    } finally {
      setSubmitting(false)
    }
  }

  if (submittedId) {
    return (
      <div className="min-h-screen" style={{ background: 'var(--bg-primary)' }}>
        <Navbar />
        <main className="flex items-center justify-center" style={{ minHeight: 'calc(100vh - 72px)', paddingTop: '72px' }}>
          <div className="text-center max-w-md px-6">
            <div className="w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6"
              style={{ background: 'rgba(16,185,129,0.15)', border: '2px solid #10B981' }}>
              <Check size={36} style={{ color: '#10B981' }} />
            </div>
            <h2 className="font-syne font-bold text-3xl text-white mb-3">Submitted!</h2>
            <p className="text-base mb-2" style={{ color: 'var(--text-secondary)' }}>
              Your dataset is being verified. We'll notify you once it's live on the marketplace.
            </p>
            <p className="text-xs font-mono mb-8" style={{ color: 'var(--text-muted)' }}>ID: {submittedId}</p>
            <div className="flex flex-col gap-3">
              <button onClick={() => { setStep(0); setFile(null); setSubmittedId(null) }} className="btn-primary justify-center py-3">
                Upload Another
              </button>
              <button onClick={() => router.push('/dashboard/seller')} className="btn-secondary justify-center py-3">
                Back to Dashboard
              </button>
            </div>
          </div>
        </main>
      </div>
    )
  }

  return (
    <div className="min-h-screen" style={{ background: 'var(--bg-primary)' }}>
      <Navbar />

      <main className="pt-[72px]">
        <div className="sticky top-[72px] z-30 px-8 py-4"
          style={{ background: 'rgba(10,14,26,0.95)', backdropFilter: 'blur(20px)', borderBottom: '1px solid var(--border)' }}>
          <h1 className="font-syne font-bold text-xl text-white">Upload Dataset</h1>
        </div>

        <div className="p-8 max-w-2xl mx-auto">
          {/* Step indicator */}
          <div className="flex items-center gap-0 mb-10">
            {STEPS.map((s, i) => (
              <div key={i} className="flex items-center flex-1">
                <div className="flex items-center gap-2 flex-shrink-0">
                  <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-mono font-bold transition-all"
                    style={{
                      background: i < step ? '#10B981' : i === step ? 'var(--accent-blue)' : 'var(--bg-card)',
                      border: `2px solid ${i < step ? '#10B981' : i === step ? 'var(--accent-blue)' : 'var(--border)'}`,
                      color: i <= step ? 'white' : 'var(--text-muted)',
                    }}>
                    {i < step ? <Check size={14} /> : i + 1}
                  </div>
                  <span className="text-xs font-dm hidden sm:block" style={{ color: i === step ? 'var(--text-primary)' : 'var(--text-muted)' }}>{s}</span>
                </div>
                {i < STEPS.length - 1 && (
                  <div className="flex-1 h-px mx-3" style={{ background: i < step ? '#10B981' : 'var(--border)' }} />
                )}
              </div>
            ))}
          </div>

          {/* Step 0: Upload */}
          {step === 0 && (
            <div className="space-y-6">
              <div
                className="border-2 border-dashed rounded-2xl p-12 text-center transition-all cursor-pointer"
                style={{
                  borderColor: dragging ? 'var(--accent-blue)' : 'var(--border)',
                  background: dragging ? 'rgba(79,110,247,0.05)' : 'var(--bg-card)',
                }}
                onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
                onDragLeave={() => setDragging(false)}
                onDrop={handleDrop}
                onClick={() => fileRef.current?.click()}>
                <input ref={fileRef} type="file" className="hidden"
                  accept=".csv,.json,.parquet,.xlsx,.xls,.xml,.zip"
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
                    <p className="text-sm mb-3" style={{ color: 'var(--text-secondary)' }}>CSV, JSON, Parquet, Excel, XML, ZIP</p>
                  </div>
                )}
              </div>
              <button disabled={!file} onClick={() => setStep(1)}
                className="btn-primary w-full justify-center py-3.5 text-base disabled:opacity-40 disabled:cursor-not-allowed">
                Continue <ChevronRight size={18} />
              </button>
            </div>
          )}

          {/* Step 1: Metadata */}
          {step === 1 && (
            <div className="space-y-5">
              <div>
                <label className="block text-sm font-dm font-medium text-white mb-2">Title *</label>
                <input className="input" placeholder="e.g. French Real Estate Transactions 2024"
                  value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
              </div>
              <div>
                <label className="block text-sm font-dm font-medium text-white mb-2">Category *</label>
                <select className="input" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                  <option value="">Select a category</option>
                  {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm font-dm font-medium text-white mb-2">Description *</label>
                <textarea className="input resize-none" rows={4}
                  placeholder="Describe what your dataset contains, how it was collected, and possible use cases..."
                  value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
              </div>
              <div>
                <label className="block text-sm font-dm font-medium text-white mb-2">Tags</label>
                <div className="input flex flex-wrap gap-2 min-h-[44px] cursor-text" onClick={() => document.getElementById('tag-input')?.focus()}>
                  {tags.map((t) => (
                    <span key={t} className="badge badge-blue flex items-center gap-1">
                      {t} <button onClick={() => setTags(tags.filter((x) => x !== t))}><X size={10} /></button>
                    </span>
                  ))}
                  <input id="tag-input" className="flex-1 min-w-24 bg-transparent outline-none text-sm font-dm"
                    style={{ color: 'var(--text-primary)' }}
                    placeholder={tags.length === 0 ? 'Type and press Enter...' : ''}
                    value={tagInput} onChange={(e) => setTagInput(e.target.value)} onKeyDown={addTag} />
                </div>
              </div>
              <div>
                <label className="block text-sm font-dm font-medium text-white mb-2">Data Origin</label>
                <select className="input" value={form.origin} onChange={(e) => setForm({ ...form, origin: e.target.value })}>
                  <option value="">Select origin</option>
                  <option>Original data collection</option>
                  <option>Public source (processed)</option>
                  <option>Open government data</option>
                  <option>Partnership data</option>
                </select>
              </div>
              <div className="flex items-start gap-3 p-4 rounded-xl" style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border)' }}>
                <div onClick={() => setForm({ ...form, gdprChecked: !form.gdprChecked })}
                  className="w-5 h-5 rounded flex items-center justify-center mt-0.5 cursor-pointer flex-shrink-0"
                  style={{ background: form.gdprChecked ? 'var(--accent-blue)' : 'transparent', border: `2px solid ${form.gdprChecked ? 'var(--accent-blue)' : 'var(--border)'}` }}>
                  {form.gdprChecked && <Check size={12} className="text-white" />}
                </div>
                <p className="text-sm font-dm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  I confirm this dataset complies with GDPR and does not contain personal data without proper consent.
                </p>
              </div>
              <div className="flex gap-3">
                <button onClick={() => setStep(0)} className="btn-ghost flex-1 justify-center">← Back</button>
                <button disabled={!form.title || !form.category || !form.description || !form.gdprChecked}
                  onClick={() => setStep(2)}
                  className="btn-primary flex-1 justify-center disabled:opacity-40 disabled:cursor-not-allowed">
                  Continue <ChevronRight size={18} />
                </button>
              </div>
            </div>
          )}

          {/* Step 2: Pricing */}
          {step === 2 && (
            <div className="space-y-5">
              <div className="flex items-center gap-4 p-4 rounded-xl cursor-pointer transition-all"
                style={{ background: form.freeAccess ? 'rgba(16,185,129,0.08)' : 'var(--bg-card)', border: `1px solid ${form.freeAccess ? '#10B981' : 'var(--border)'}` }}
                onClick={() => setForm({ ...form, freeAccess: !form.freeAccess, price: '' })}>
                <div className="w-5 h-5 rounded-full border-2 flex items-center justify-center"
                  style={{ borderColor: form.freeAccess ? '#10B981' : 'var(--border)' }}>
                  {form.freeAccess && <div className="w-2.5 h-2.5 rounded-full bg-green-400" />}
                </div>
                <div>
                  <p className="font-dm font-semibold text-white">Make this dataset free</p>
                  <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>Great for visibility and building reputation</p>
                </div>
              </div>
              {!form.freeAccess && (
                <div>
                  <label className="block text-sm font-dm font-medium text-white mb-2">Price (€) *</label>
                  <div className="relative">
                    <DollarSign size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-muted)' }} />
                    <input type="number" min="1" className="input pl-9" placeholder="e.g. 45"
                      value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} />
                  </div>
                  <p className="text-xs mt-2" style={{ color: 'var(--text-muted)' }}>You earn 90% · DA/TRUST takes 10% commission</p>
                </div>
              )}
              {!form.freeAccess && form.price && (
                <div className="p-4 rounded-xl" style={{ background: 'rgba(79,110,247,0.08)', border: '1px solid rgba(79,110,247,0.2)' }}>
                  <p className="text-sm font-dm font-semibold text-white mb-3">Revenue estimate (90% share)</p>
                  {[10, 50, 100].map((n) => (
                    <div key={n} className="flex justify-between text-sm font-dm mb-2">
                      <span style={{ color: 'var(--text-secondary)' }}>{n} sales/month</span>
                      <span className="font-mono font-semibold" style={{ color: '#10B981' }}>
                        €{(parseFloat(form.price) * 0.9 * n).toFixed(0)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
              <div>
                <label className="block text-sm font-dm font-medium text-white mb-2">License</label>
                <select className="input" value={form.license} onChange={(e) => setForm({ ...form, license: e.target.value })}>
                  <option value="commercial">Commercial Use</option>
                  <option value="research">Research Only</option>
                  <option value="personal">Personal Use</option>
                  <option value="cc0">CC0 (Public Domain)</option>
                </select>
              </div>
              <div className="flex gap-3">
                <button onClick={() => setStep(1)} className="btn-ghost flex-1 justify-center">← Back</button>
                <button onClick={() => setStep(3)} className="btn-primary flex-1 justify-center">
                  Review <ChevronRight size={18} />
                </button>
              </div>
            </div>
          )}

          {/* Step 3: Review & Submit */}
          {step === 3 && (
            <div className="space-y-5">
              <div className="card space-y-4">
                <h3 className="font-syne font-semibold text-white">Summary</h3>
                <div className="grid grid-cols-2 gap-4 text-sm font-dm">
                  <div><p style={{ color: 'var(--text-muted)' }}>File</p><p className="text-white font-medium mt-0.5 truncate">{file?.name}</p></div>
                  <div><p style={{ color: 'var(--text-muted)' }}>Size</p><p className="text-white font-medium mt-0.5">{file ? `${(file.size / 1024 / 1024).toFixed(2)} MB` : '—'}</p></div>
                  <div><p style={{ color: 'var(--text-muted)' }}>Title</p><p className="text-white font-medium mt-0.5">{form.title}</p></div>
                  <div><p style={{ color: 'var(--text-muted)' }}>Category</p><p className="text-white font-medium mt-0.5">{form.category}</p></div>
                  <div><p style={{ color: 'var(--text-muted)' }}>Price</p><p className="font-mono font-bold mt-0.5" style={{ color: 'var(--accent-blue)' }}>{form.freeAccess ? 'Free' : `€${form.price}`}</p></div>
                  <div><p style={{ color: 'var(--text-muted)' }}>License</p><p className="text-white font-medium mt-0.5 capitalize">{form.license}</p></div>
                </div>
                {tags.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {tags.map((t) => <span key={t} className="badge badge-blue">{t}</span>)}
                  </div>
                )}
              </div>

              {submitError && (
                <div className="flex items-center gap-2 p-3 rounded-xl text-sm font-dm"
                  style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.2)', color: '#FCA5A5' }}>
                  <AlertCircle size={15} className="flex-shrink-0" /> {submitError}
                </div>
              )}

              <div className="p-4 rounded-xl flex items-start gap-3"
                style={{ background: 'rgba(79,110,247,0.08)', border: '1px solid rgba(79,110,247,0.2)' }}>
                <AlertCircle size={16} style={{ color: 'var(--accent-blue)', flexShrink: 0, marginTop: 2 }} />
                <p className="text-sm font-dm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  After submission, our automated pipeline verifies quality, PII detection, and GDPR compliance. You'll be notified when it's live.
                </p>
              </div>

              <div className="flex gap-3">
                <button onClick={() => setStep(2)} className="btn-ghost flex-1 justify-center">← Back</button>
                <button onClick={handleSubmit} disabled={submitting}
                  className="btn-primary flex-1 justify-center py-3.5 disabled:opacity-60">
                  {submitting
                    ? <><Loader2 size={16} className="animate-spin" />Uploading...</>
                    : <><Send size={16} />Submit for Verification</>
                  }
                </button>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  )
}
