'use client'
import { useState, useEffect } from 'react'
import Link from 'next/link'
import { Menu, X } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import Wordmark from '@/components/ui/Wordmark'
import UserMenu from '@/components/layout/UserMenu'

export default function Navbar() {
  const { user, logout, loading } = useAuth()
  const [scrolled, setScrolled] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 20)
    window.addEventListener('scroll', handleScroll)
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  const dashboardHref = user?.role === 'buyer' ? '/dashboard/buyer' : '/dashboard/seller'

  return (
    <nav className="fixed top-0 left-0 right-0 z-50 transition-all duration-300"
      style={{
        background: scrolled ? 'rgba(14,10,28,0.9)' : 'transparent',
        backdropFilter: scrolled ? 'blur(20px)' : 'none',
        borderBottom: scrolled ? '1px solid rgba(43,34,72,0.9)' : 'none',
      }}>
      <div className="max-w-7xl mx-auto px-6 h-18 flex items-center justify-between py-4">
        <Link href="/"><Wordmark size="sm" mark={false} /></Link>

        <div className="hidden md:flex items-center gap-1 px-2 py-1 rounded-full"
          style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border)' }}>
          {[{ label: 'Browse', href: '/browse' }, { label: 'Sell', href: '/sell' }, { label: 'Requests', href: '/requests' }, { label: 'Free report', href: '/report' }, { label: 'Pricing', href: '/pricing' }].map((item) => (
            <Link key={item.label} href={item.href} className="nav-link">{item.label}</Link>
          ))}
        </div>

        <div className="hidden md:flex items-center gap-3">
          {loading ? (
            <div className="w-8 h-8 rounded-full animate-pulse" style={{ background: 'var(--border)' }} />
          ) : user ? (
            <UserMenu />
          ) : (
            <>
              <Link href="/auth/login" className="btn-ghost text-sm">Sign In</Link>
              <Link href="/auth/register" className="btn-primary text-sm py-2.5 px-5">Get Started</Link>
            </>
          )}
        </div>

        <button className="md:hidden p-2 rounded-lg" style={{ background: 'rgba(79,110,247,0.1)' }}
          onClick={() => setMobileOpen(!mobileOpen)}>
          {mobileOpen ? <X size={20} className="text-white" /> : <Menu size={20} className="text-white" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="md:hidden px-6 pb-6 pt-2 flex flex-col gap-2" style={{ background: 'rgba(10,14,26,0.98)' }}>
          <Link href="/browse" className="btn-ghost text-sm justify-start" onClick={() => setMobileOpen(false)}>Browse</Link>
          <Link href="/sell" className="btn-ghost text-sm justify-start" onClick={() => setMobileOpen(false)}>Sell</Link>
          <Link href="/requests" className="btn-ghost text-sm justify-start" onClick={() => setMobileOpen(false)}>Requests</Link>
          <Link href="/report" className="btn-ghost text-sm justify-start" onClick={() => setMobileOpen(false)}>Free report</Link>
          <hr className="my-2" style={{ borderColor: 'var(--border)' }} />
          {user ? (
            <>
              <Link href={dashboardHref} className="btn-ghost text-sm justify-start" onClick={() => setMobileOpen(false)}>Dashboard</Link>
              <button onClick={() => { logout(); setMobileOpen(false) }} className="btn-ghost text-sm justify-start" style={{ color: 'var(--danger)' }}>Sign Out</button>
            </>
          ) : (
            <>
              <Link href="/auth/login" className="btn-ghost text-sm justify-start" onClick={() => setMobileOpen(false)}>Sign In</Link>
              <Link href="/auth/register" className="btn-primary text-sm justify-center" onClick={() => setMobileOpen(false)}>Get Started</Link>
            </>
          )}
        </div>
      )}
    </nav>
  )
}
