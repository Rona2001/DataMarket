import api, { tokenStore, API_BASE } from './api'
export { tokenStore }

// ─────────────────────────────────────────────────────────────────────────────
// TYPES (mirroring backend schemas)
// ─────────────────────────────────────────────────────────────────────────────

export type UserRole = 'buyer' | 'seller' | 'both' | 'admin'

export interface User {
  id: string
  email: string
  full_name: string
  avatar_url: string | null
  organization: string | null
  role: UserRole
  is_active: boolean
  is_verified: boolean
  is_premium: boolean
  bio: string | null
  website: string | null
  created_at: string
  last_login: string | null
}

export interface TokenResponse {
  access_token: string
  refresh_token: string
  token_type: string
}

export interface Dataset {
  id: string
  title: string
  slug: string
  description: string
  category: string
  // backend returns data_format, we alias for convenience
  data_format: string
  format?: string        // alias populated client-side
  price: number
  is_free: boolean
  tags: string[]
  num_rows: number | null
  num_columns: number | null
  row_count?: number | null   // alias
  column_count?: number | null // alias
  file_size_bytes: number | null
  quality_score: number | null
  status: string
  view_count: number
  download_count: number
  purchase_count?: number  // alias for download_count
  seller_id: string
  seller_name?: string
  created_at: string
  updated_at?: string
  published_at?: string | null
  // verification extras
  pii_risk_level?: string
  sample_url?: string | null
  contains_pii?: boolean
  gdpr_compliant?: boolean
  average_rating?: number | null
  license_type?: string | null
  preview_url?: string | null
  verification_report?: VerificationReport | null
}

// ── Structured sample preview (spec §6) ─────────────────────────────────────────

export interface PreviewColumn {
  name: string
  dtype: string
  null_pct: number
}

export interface DatasetPreview {
  columns: PreviewColumn[]
  rows: Record<string, any>[]
  num_rows: number
  num_columns: number
  preview_rows: number
  truncated: boolean
}

export interface DatasetListResponse {
  items: Dataset[]
  total: number
  page: number
  page_size: number
  pages: number
}

// ── Verification report (mirrors app/verification/pipeline.py) ──────────────────

export interface VerificationDimension {
  score: number
  details: Record<string, any>
}

export interface FlaggedColumn {
  column: string
  risk_level: 'low' | 'medium' | 'high'
  pii_types: string[]
  match_count: number
}

export interface PiiReport {
  pii_detected: boolean
  risk_level: 'none' | 'low' | 'medium' | 'high'
  flagged_columns: FlaggedColumn[]
  summary: string
}

export interface VerificationReport {
  dataset_id: string
  verified_at?: string
  passed: boolean
  rejection_reason: string | null
  steps: {
    fetch?: { status: string; size_bytes?: number; error?: string }
    parse?: { status: string; num_rows?: number; num_columns?: number; reason?: string }
    pii_scan?: PiiReport & { action?: string }
    quality_score?: {
      score: number
      label: 'verified' | 'reviewed' | 'needs_improvement'
      passed: boolean
      dimensions: Record<string, VerificationDimension>
      recommendations: string[]
    }
  }
}

export interface VerificationResponse {
  dataset_id: string
  status: string
  quality_score: number | null
  report: VerificationReport | null
}

// ── Free Quality Report (public lead magnet — spec §4) ──────────────────────────

export interface AnalysisReport {
  parseable: boolean
  passed: boolean
  quality_score: number | null
  label: string | null
  pii_risk_level: string
  steps: {
    parse?: { status: string; num_rows?: number; num_columns?: number; reason?: string }
    pii_scan?: PiiReport
    quality_score?: {
      score: number
      label: 'verified' | 'reviewed' | 'needs_improvement'
      passed: boolean
      dimensions: Record<string, VerificationDimension>
      recommendations: string[]
    }
  }
}

export interface QualityReport {
  token: string
  status: 'processing' | 'completed' | 'failed'
  filename: string | null
  data_format: string | null
  file_size_bytes: number | null
  checksum: string | null
  quality_score: number | null
  pii_risk_level: string | null
  report: AnalysisReport | null
  created_at: string
  share_url?: string
}

export interface Purchase {
  id: string
  dataset_id: string
  buyer_id: string
  amount: number
  status: string
  created_at: string
  dataset?: Dataset
}

export interface PaymentIntentResponse {
  purchase_id: string
  client_secret: string | null
  amount_eur: number | null
  platform_fee_eur: number | null
  seller_payout_eur: number | null
  dataset_title: string
  is_free: boolean
  signed_url: string | null
}

export interface DownloadResponse {
  download_url?: string
  signed_url?: string
  expires_in_seconds: number
  dataset_id?: string
  dataset_title?: string
  checksum?: string
}

// ─────────────────────────────────────────────────────────────────────────────
// AUTH
// ─────────────────────────────────────────────────────────────────────────────

export const authApi = {
  register: async (data: {
    email: string
    password: string
    full_name: string
    role?: UserRole
    organization?: string
  }): Promise<User> => {
    const res = await api.post('/auth/register', data)
    return res.data
  },

  login: async (email: string, password: string): Promise<TokenResponse> => {
    // Backend expects OAuth2 form data
    const form = new URLSearchParams()
    form.append('username', email)
    form.append('password', password)
    const res = await api.post('/auth/login', form, {
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    })
    return res.data
  },

  me: async (): Promise<User> => {
    const res = await api.get('/auth/me')
    return res.data
  },


  uploadAvatar: async (file: File): Promise<{ avatar_url: string }> => {
    const form = new FormData()
    form.append('file', file)
    const res = await api.post('/users/me/avatar', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    return res.data
  },

  removeAvatar: async (): Promise<void> => { await api.delete('/users/me/avatar') },

  forgotPassword: async (email: string): Promise<void> => {
    await api.post('/auth/forgot-password', { email })
  },

  resetPassword: async (token: string, newPassword: string): Promise<void> => {
    await api.post('/auth/reset-password', { token, new_password: newPassword })
  },

  deleteAccount: async (password: string): Promise<void> => {
    await api.delete('/users/me', { data: { password } })
  },
}

// ─────────────────────────────────────────────────────────────────────────────
// DATASETS
// ─────────────────────────────────────────────────────────────────────────────

function normalizeDataset(d: any): Dataset {
  return {
    ...d,
    format: d.data_format ?? d.format ?? '',
    data_format: d.data_format ?? d.format ?? '',
    row_count: d.num_rows ?? d.row_count ?? null,
    column_count: d.num_columns ?? d.column_count ?? null,
    num_rows: d.num_rows ?? d.row_count ?? null,
    num_columns: d.num_columns ?? d.column_count ?? null,
    purchase_count: d.download_count ?? d.purchase_count ?? 0,
    download_count: d.download_count ?? d.purchase_count ?? 0,
    file_size_bytes: d.file_size_bytes ?? null,
    category: d.category ?? '',
    tags: d.tags ?? [],
  }
}

export const datasetApi = {
  browse: async (params: {
    page?: number
    page_size?: number
    category?: string
    search?: string
    min_price?: number
    max_price?: number
    free_only?: boolean
  } = {}): Promise<DatasetListResponse> => {
    const res = await api.get('/datasets', { params })
    const data = res.data
    return { ...data, items: (data.items ?? []).map(normalizeDataset) }
  },

  getById: async (id: string): Promise<Dataset> => {
    const res = await api.get(`/datasets/${id}`)
    return normalizeDataset(res.data)
  },

  getMine: async (): Promise<Dataset[]> => {
    const res = await api.get('/datasets/mine/list')
    return (Array.isArray(res.data) ? res.data : []).map(normalizeDataset)
  },

  upload: async (
    file: File,
    metadata: {
      title: string
      description: string
      category: string
      price: number
      tags?: string[]
      data_origin?: string
      license_type?: string
    }
  ): Promise<Dataset> => {
    const form = new FormData()
    form.append('file', file)
    form.append('metadata', JSON.stringify(metadata))
    const res = await api.post('/datasets', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    return res.data
  },

  update: async (id: string, data: Partial<Dataset>): Promise<Dataset> => {
    const res = await api.patch(`/datasets/${id}`, data)
    return res.data
  },

  publish: async (id: string): Promise<Dataset> => {
    const res = await api.post(`/datasets/${id}/publish`)
    return res.data
  },

  unpublish: async (id: string): Promise<Dataset> => {
    const res = await api.post(`/datasets/${id}/unpublish`)
    return res.data
  },

  delete: async (id: string): Promise<void> => {
    await api.delete(`/datasets/${id}`)
  },

  triggerVerification: async (id: string): Promise<Dataset> => {
    const res = await api.post(`/datasets/${id}/verify`)
    return normalizeDataset(res.data)
  },

  getVerification: async (id: string): Promise<VerificationResponse> => {
    const res = await api.get(`/datasets/${id}/verification`)
    return res.data
  },
}

// ── Dataset Chatbot (spec §14) ──────────────────────────────────────────────────

export interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
}

export interface ChatDatasetCard {
  id: string
  title: string
  category: string | null
  data_format: string | null
  num_rows: number | null
  price: number
  is_free: boolean
  quality_score: number | null
}

export interface ChatAnswer {
  answer: string
  disclaimer: string
  datasets: ChatDatasetCard[]                               // datasets Datia recommended
  context_dataset: { id: string; title: string } | null    // the dataset page it answered about
  premium_required: boolean
}

export interface RequestDraft {
  domain: string | null
  data_types: string[]
  volume: string | null
  intended_use: string | null
  rgpd_constraint: string | null
  budget_range: string | null
  free_text: string | null
}

export interface DatasetQuestions {
  dataset_id: string
  total: number
  unanswered_total: number
  questions: { question: string; answered: boolean; created_at: string }[]
}

export const chatApi = {
  /** Ask Datia. Pass the id of the dataset page the user is on, if any. */
  ask: async (
    message: string,
    history: ChatMessage[],
    datasetId?: string | null,
  ): Promise<ChatAnswer> => {
    const res = await api.post('/chat', { message, history, dataset_id: datasetId || null })
    return res.data
  },

  /**
   * Same as ask(), streamed: onDelta receives the text as the model writes it,
   * and the returned ChatAnswer carries the final, cleaned answer. Falls back
   * to the plain endpoint when streaming is not possible.
   */
  askStream: async (
    message: string,
    history: ChatMessage[],
    datasetId: string | null | undefined,
    onDelta: (text: string) => void,
  ): Promise<ChatAnswer> => {
    const body = JSON.stringify({ message, history, dataset_id: datasetId || null })
    let res: Response
    try {
      res = await fetch(`${API_BASE}/api/v1/chat/stream`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenStore.getAccess() ?? ''}` },
        body,
      })
    } catch {
      return chatApi.ask(message, history, datasetId)
    }
    // Expired token, limits and validation errors: let axios handle them (refresh + error shape).
    if (!res.ok || !res.body) return chatApi.ask(message, history, datasetId)

    const reader = res.body.getReader()
    const decoder = new TextDecoder()
    let buffer = ''
    let final: ChatAnswer | null = null
    for (;;) {
      const { value, done } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })
      const events = buffer.split('\n\n')
      buffer = events.pop() ?? ''
      for (const raw of events) {
        const line = raw.split('\n').find((l) => l.startsWith('data:'))
        if (!line) continue
        let event: any
        try { event = JSON.parse(line.slice(5)) } catch { continue }
        if (event.type === 'delta') onDelta(event.text)
        else if (event.type === 'done') final = event as ChatAnswer
        else if (event.type === 'error') throw new Error(event.detail)
      }
    }
    if (!final) throw new Error('The answer was interrupted. Please try again.')
    return final
  },

  /** Turn the conversation into a pre-filled request-board survey. */
  requestDraft: async (history: ChatMessage[]): Promise<RequestDraft> => {
    const res = await api.post('/chat/request-draft', { history })
    return res.data
  },

  /** Seller: what buyers asked Datia about one of my datasets (anonymous). */
  questions: async (datasetId: string): Promise<DatasetQuestions> => {
    const res = await api.get(`/datasets/${datasetId}/questions`)
    return res.data
  },
}

// ── Premium subscription ────────────────────────────────────────────────────────

export interface BillingStatus {
  is_premium: boolean
  status: string | null
  current_period_end: string | null
  cancel_at_period_end: boolean
  price_eur: number
}

const origin = () => (typeof window !== 'undefined' ? window.location.origin : null)

export const billingApi = {
  status: async (): Promise<BillingStatus> => (await api.get('/billing/status')).data,
  /** Returns the Stripe Checkout URL to send the browser to. */
  checkout: async (): Promise<string> => (await api.post('/billing/checkout', { origin: origin() })).data.checkout_url,
  /** Confirm the subscription after Stripe redirects back. */
  sync: async (sessionId?: string | null): Promise<BillingStatus> =>
    (await api.post('/billing/sync', { session_id: sessionId || null })).data,
  cancel: async (): Promise<BillingStatus> => (await api.post('/billing/cancel')).data,
  resume: async (): Promise<BillingStatus> => (await api.post('/billing/resume')).data,
  /** Stripe page to change the card and download invoices. */
  portal: async (): Promise<string> => (await api.post('/billing/portal', { origin: origin() })).data.portal_url,
}

// ── Reviews & Ratings (spec §13) ────────────────────────────────────────────────

export interface Review {
  id: string
  dataset_id: string
  rating: number
  tags: string[]
  text: string | null
  reviewer_name: string | null
  seller_response: string | null
  seller_responded_at: string | null
  created_at: string
}

export const REVIEW_TAGS: { value: string; label: string }[] = [
  { value: 'as_described', label: 'As described' },
  { value: 'clean_schema', label: 'Clean schema' },
  { value: 'good_documentation', label: 'Good documentation' },
  { value: 'good_value', label: 'Good value' },
  { value: 'responsive_seller', label: 'Responsive seller' },
]

export const reviewApi = {
  list: async (datasetId: string): Promise<Review[]> => {
    const res = await api.get(`/datasets/${datasetId}/reviews`)
    return res.data
  },
  eligibility: async (datasetId: string): Promise<{ can_review: boolean; reason: string }> => {
    const res = await api.get(`/datasets/${datasetId}/reviews/eligibility`)
    return res.data
  },
  create: async (datasetId: string, data: { rating: number; tags: string[]; text?: string }): Promise<Review> => {
    const res = await api.post(`/datasets/${datasetId}/reviews`, data)
    return res.data
  },
  respond: async (reviewId: string, response: string): Promise<Review> => {
    const res = await api.post(`/reviews/${reviewId}/respond`, { response })
    return res.data
  },
}

// ── Seller Quality Profile (spec §12) ───────────────────────────────────────────

export interface SellerProfile {
  id: string
  full_name: string
  organization: string | null
  role: string
  is_premium: boolean
  bio: string | null
  website: string | null
  created_at: string
  dataset_count: number
  avg_quality_score: number | null
  total_sales: number
  avg_rating: number | null
  datasets: Dataset[]
}

// ── Dataset Request Board (spec §10) ────────────────────────────────────────────

export type RequestStatus = 'draft' | 'pending' | 'published' | 'fulfilled' | 'rejected' | 'archived'

export interface DatasetRequest {
  id: string
  title: string
  domain: string | null
  data_types: string[]
  volume: string | null
  intended_use: string | null
  rgpd_constraint: string | null
  budget_range: string | null
  deadline: string | null
  free_text: string | null
  status: RequestStatus
  response_count: number
  created_at: string
  published_at: string | null
}

export interface RequestListResponse {
  items: DatasetRequest[]
  total: number
  page: number
  page_size: number
  pages: number
}

export interface RequestInput {
  domain: string
  data_types: string[]
  volume: string
  intended_use: string
  rgpd_constraint: string
  budget_range: string
  deadline?: string
  free_text?: string
}

export const requestApi = {
  create: async (data: RequestInput): Promise<DatasetRequest> => {
    const res = await api.post('/requests', data)
    return res.data
  },
  update: async (id: string, data: Partial<RequestInput>): Promise<DatasetRequest> => {
    const res = await api.patch(`/requests/${id}`, data)
    return res.data
  },
  submit: async (id: string): Promise<DatasetRequest> => {
    const res = await api.post(`/requests/${id}/submit`)
    return res.data
  },
  fulfill: async (id: string): Promise<DatasetRequest> => {
    const res = await api.post(`/requests/${id}/fulfill`)
    return res.data
  },
  browse: async (params: {
    page?: number
    domain?: string
    data_type?: string
    intended_use?: string
    budget_range?: string
  } = {}): Promise<RequestListResponse> => {
    const res = await api.get('/requests', { params })
    return res.data
  },
  get: async (id: string): Promise<DatasetRequest> => {
    const res = await api.get(`/requests/${id}`)
    return res.data
  },
  mine: async (): Promise<DatasetRequest[]> => {
    const res = await api.get('/requests/mine')
    return res.data
  },
  respond: async (id: string, data: { dataset_id?: string; message?: string }) => {
    const res = await api.post(`/requests/${id}/respond`, data)
    return res.data
  },
}

// ── Category Alerts / Notify Me (spec §11) ──────────────────────────────────────

export interface CategoryFollow {
  id: string
  category: string
  created_at: string
}

export const alertApi = {
  mine: async (): Promise<CategoryFollow[]> => {
    const res = await api.get('/alerts/mine')
    return res.data
  },
  follow: async (category: string): Promise<CategoryFollow> => {
    const res = await api.post('/alerts/follow', { category })
    return res.data
  },
  unfollow: async (category: string): Promise<void> => {
    await api.post('/alerts/unfollow', { category })
  },
  unsubscribe: async (token: string): Promise<{ unsubscribed: boolean; category: string }> => {
    const res = await api.get(`/alerts/unsubscribe/${token}`)
    return res.data
  },
}

// ─────────────────────────────────────────────────────────────────────────────
// FREE QUALITY REPORT (public — no auth)
// ─────────────────────────────────────────────────────────────────────────────

export const reportApi = {
  create: async (file: File, email: string): Promise<QualityReport> => {
    const form = new FormData()
    form.append('file', file)
    form.append('email', email)
    const res = await api.post('/reports', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    return res.data
  },

  get: async (token: string): Promise<QualityReport> => {
    const res = await api.get(`/reports/${token}`)
    return res.data
  },
}

// ─────────────────────────────────────────────────────────────────────────────
// PURCHASES
// ─────────────────────────────────────────────────────────────────────────────

export const purchaseApi = {
  initiate: async (dataset_id: string): Promise<PaymentIntentResponse> => {
    const res = await api.post('/purchases', { dataset_id })
    return res.data
  },

  list: async (): Promise<Purchase[]> => {
    const res = await api.get('/purchases')
    return res.data
  },

  getDownloadUrl: async (purchaseId: string): Promise<DownloadResponse> => {
    const res = await api.get(`/purchases/${purchaseId}/download`)
    return res.data
  },


  openDispute: async (purchaseId: string, reason: string) => {
    const res = await api.post(`/purchases/${purchaseId}/dispute`, { reason })
    return res.data
  },
}

// ─────────────────────────────────────────────────────────────────────────────
// SELLER
// ─────────────────────────────────────────────────────────────────────────────

export const sellerApi = {
  getOnboardingUrl: async (): Promise<{ onboarding_url: string }> => {
    // Stripe needs to know where to send the seller back to after onboarding.
    const origin = typeof window !== 'undefined' ? window.location.origin : ''
    const res = await api.get('/seller/onboarding', {
      params: {
        return_url: `${origin}/dashboard/seller?payouts=done`,
        refresh_url: `${origin}/dashboard/seller`,
      },
    })
    return res.data
  },

  getPayoutStatus: async () => {
    const res = await api.get('/seller/payout-status')
    return res.data
  },

  getProfile: async (id: string): Promise<SellerProfile> => {
    const res = await api.get(`/sellers/${id}`)
    return { ...res.data, datasets: (res.data.datasets ?? []).map(normalizeDataset) }
  },
}

// ─────────────────────────────────────────────────────────────────────────────
// FAVOURITES
// ─────────────────────────────────────────────────────────────────────────────

export const favoriteApi = {
  list: async (): Promise<Dataset[]> => {
    const res = await api.get('/favorites')
    return (res.data ?? []).map(normalizeDataset)
  },
  ids: async (): Promise<string[]> => {
    const res = await api.get('/favorites/ids')
    return res.data ?? []
  },
  add: async (id: string): Promise<void> => { await api.post(`/favorites/${id}`) },
  remove: async (id: string): Promise<void> => { await api.delete(`/favorites/${id}`) },
}

// ─────────────────────────────────────────────────────────────────────────────
// HELPERS
// ─────────────────────────────────────────────────────────────────────────────

/** Format bytes to human-readable size */
export function formatBytes(bytes: number | null): string {
  if (!bytes) return '—'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`
  return `${(bytes / 1024 / 1024 / 1024).toFixed(2)} GB`
}

/** Extract API error message */
export function getApiError(error: unknown): string {
  if ((error as any)?.response?.data?.detail) {
    const detail = (error as any).response.data.detail
    if (typeof detail === 'string') return detail
    if (Array.isArray(detail)) return detail.map((d: any) => d.msg).join(', ')
  }
  if (error instanceof Error) return error.message
  return 'Something went wrong. Please try again.'
}