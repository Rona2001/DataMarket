'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Store, ShoppingBag } from 'lucide-react'

/* Segmented Seller/Buyer switch for the dashboard header. Keeps the two
   dashboards as separate pages but lets a user (esp. role 'both') flip
   between them. Highlights whichever side is currently open. */
export default function DashboardToggle() {
  const pathname = usePathname()
  const isBuyer = pathname.startsWith('/dashboard/buyer')
  const tabs = [
    { label: 'Seller', href: '/dashboard/seller', icon: Store, active: !isBuyer },
    { label: 'Buyer', href: '/dashboard/buyer', icon: ShoppingBag, active: isBuyer },
  ]
  return (
    <div className="inline-flex items-center gap-1 p-1 rounded-xl w-fit"
      style={{ background: 'var(--bg-card)', border: '1px solid var(--border)' }}>
      {tabs.map((t) => {
        const Icon = t.icon
        return (
          <Link key={t.href} href={t.href}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-dm font-medium transition-all"
            style={{
              background: t.active ? 'var(--accent-blue)' : 'transparent',
              color: t.active ? 'white' : 'var(--text-secondary)',
            }}>
            <Icon size={15} /> {t.label}
          </Link>
        )
      })}
    </div>
  )
}
