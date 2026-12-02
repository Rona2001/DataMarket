import axios from 'axios'

export const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'https://datamarket-6j7p.onrender.com'

const api = axios.create({
  baseURL: `${API_BASE}/api/v1`,
  // Render free tier cold-starts can take ~45-60s; keep the timeout above that
  timeout: 90000,
})

// Attach token to every request
api.interceptors.request.use((config) => {
  const token = tokenStore.getAccess()
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// Auto-refresh on 401
api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config
    if (error.response?.status === 401 && !original._retry) {
      original._retry = true
      const refresh = tokenStore.getRefresh()
      if (refresh) {
        try {
          const res = await axios.post(`${API_BASE}/api/v1/auth/refresh`, { refresh_token: refresh })
          tokenStore.setTokens(res.data.access_token, res.data.refresh_token)
          original.headers.Authorization = `Bearer ${res.data.access_token}`
          return api(original)
        } catch {
          tokenStore.clear()
          if (typeof window !== 'undefined') window.location.href = '/auth/login'
        }
      } else {
        tokenStore.clear()
        if (typeof window !== 'undefined') window.location.href = '/auth/login'
      }
    }
    return Promise.reject(error)
  }
)

export const tokenStore = {
  getAccess: () => (typeof window !== 'undefined' ? localStorage.getItem('dm_access') : null),
  getRefresh: () => (typeof window !== 'undefined' ? localStorage.getItem('dm_refresh') : null),
  setTokens: (access: string, refresh: string) => {
    if (typeof window === 'undefined') return
    localStorage.setItem('dm_access', access)
    localStorage.setItem('dm_refresh', refresh)
  },
  clear: () => {
    if (typeof window === 'undefined') return
    localStorage.removeItem('dm_access')
    localStorage.removeItem('dm_refresh')
  },
}

export default api
