'use client'
import { useState, useEffect } from 'react'
import { createPortal } from 'react-dom'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  LayoutDashboard, Upload, Heart, Bell,
  User, Settings, LogOut, Bot, X, ChevronDown,
} from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import Avatar from '@/components/ui/Avatar'

/** The account menu that lives in the header: a name + character avatar which
 *  opens a slide-out side drawer holding Dashboard, Alerts, Upload, etc. */
export default function UserMenu() {
  const { user, logout } = useAuth()
  const [open, setOpen] = useState(false)
  const [mounted, setMounted] = useState(false)
  const pathname = usePathname()

  useEffect(() => setMounted(true), [])

  if (!user) return null
  const isSeller = user.role === 'seller' || user.role === 'both'
  const dash = isSeller ? '/dashboard/seller' : '/dashboard/buyer'

  const links = isSeller
    ? [
        { label: 'Dashboard', href: dash, icon: LayoutDashboard },
        { label: 'Upload Dataset', href: '/upload', icon: Upload },
        { label: 'Favourites', href: '/favorites', icon: Heart },
        { label: 'Alerts', href: '/alerts', icon: Bell },
      ]
    : [
        { label: 'Dashboard', href: dash, icon: LayoutDashboard },
        { label: 'AI Assistant', href: '/chat', icon: Bot },
        { label: 'Favourites', href: '/favorites', icon: Heart },
        { label: 'Alerts', href: '/alerts', icon: Bell },
      ]

  const bottom = [
    { label: 'Profile', href: '/profile', icon: User },
    { label: 'Settings', href: '/settings', icon: Settings },
  ]

  const firstName = user.full_name?.split(' ')[0] ?? 'Account'

  return (
    <>
      <button onClick={() => setOpen(true)}
        className="flex items-center gap-2.5 pl-1.5 pr-3 py-1.5 rounded-full transition-colors hover:bg-white/5"
        style={{ border: '1px solid var(--border)' }}>
        <Avatar name={user.full_name} src={user.avatar_url} size={32} />
        <span className="text-sm font-dm text-white truncate max-w-[110px]">{firstName}</span>
        <ChevronDown size={15} style={{ color: 'var(--text-muted)' }} />
      </button>

      {open && mounted && createPortal(
        <div className="fixed inset-0 z-[80]" onClick={() => setOpen(false)}>
          <div className="absolute inset-0" style={{ background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(2px)' }} />
          <aside onClick={(e) => e.stopPropagation()}
            className="absolute top-0 right-0 h-full w-72 flex flex-col"
            style={{ background: 'var(--bg-secondary)', borderLeft: '1px solid var(--border)', animation: 'slidein 0.25s ease' }}>
            <div className="p-5 flex items-center gap-3" style={{ borderBottom: '1px solid var(--border)' }}>
              <Avatar name={user.full_name} src={user.avatar_url} size={44} />
              <div className="min-w-0 flex-1">
                <p className="font-dm font-semibold text-white truncate">{user.full_name}</p>
                <p className="text-xs truncate" style={{ color: 'var(--text-muted)' }}>{user.email}</p>
              </div>
              <button onClick={() => setOpen(false)} className="p-1.5 rounded hover:bg-white/10">
                <X size={16} style={{ color: 'var(--text-muted)' }} />
              </button>
            </div>

            <nav className="flex-1 p-3 flex flex-col gap-1 overflow-auto">
              {links.map(({ label, href, icon: Icon }) => (
                <Link key={href} href={href} onClick={() => setOpen(false)}
                  className={`nav-item ${pathname === href ? 'active' : ''}`}>
                  <Icon size={18} /> {label}
                </Link>
              ))}
              <div className="my-2" style={{ borderTop: '1px solid var(--border)' }} />
              {bottom.map(({ label, href, icon: Icon }) => (
                <Link key={href} href={href} onClick={() => setOpen(false)}
                  className={`nav-item ${pathname === href ? 'active' : ''}`}>
                  <Icon size={18} /> {label}
                </Link>
              ))}
            </nav>

            <div className="p-3" style={{ borderTop: '1px solid var(--border)' }}>
              <button onClick={() => logout()} className="nav-item w-full text-left" style={{ color: 'var(--danger)' }}>
                <LogOut size={18} /> Logout
              </button>
            </div>
          </aside>
        </div>,
        document.body,
      )}
    </>
  )
}
