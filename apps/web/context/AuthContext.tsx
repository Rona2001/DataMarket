'use client'
import { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { authApi, User, tokenStore } from '@/lib/services'
import { API_BASE } from '@/lib/api'

interface AuthContextType {
  user: User | null
  loading: boolean
  login: (email: string, password: string) => Promise<void>
  register: (data: { email: string; password: string; full_name: string; role?: string }) => Promise<void>
  logout: () => void
  refreshUser: () => Promise<void>
}

const AuthContext = createContext<AuthContextType | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const router = useRouter()

  const refreshUser = useCallback(async () => {
    if (!tokenStore.getAccess()) { setLoading(false); return }
    try {
      const me = await authApi.me()
      setUser(me)
    } catch {
      tokenStore.clear()
      setUser(null)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    // Wake the Render backend early so it's warm by the time the user acts
    fetch(`${API_BASE}/health`).catch(() => {})
    refreshUser()
  }, [refreshUser])

  const login = async (email: string, password: string) => {
    const tokens = await authApi.login(email, password)
    tokenStore.setTokens(tokens.access_token, tokens.refresh_token)
    const me = await authApi.me()
    setUser(me)
    // Redirect based on role
    if (me.role === 'seller' || me.role === 'both' || me.role === 'admin') {
      router.push('/dashboard/seller')
    } else {
      router.push('/dashboard/buyer')
    }
  }

  const register = async (data: { email: string; password: string; full_name: string; role?: string }) => {
    const newUser = await authApi.register(data as any)
    // Auto-login after register
    await login(data.email, data.password)
  }

  const logout = () => {
    tokenStore.clear()
    setUser(null)
    router.push('/auth/login')
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
