'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Heart, Loader2, Search } from 'lucide-react'
import Navbar from '@/components/layout/Navbar'
import DatasetCard from '@/components/ui/DatasetCard'
import { favoriteApi, formatBytes, Dataset } from '@/lib/services'
import { useAuth } from '@/context/AuthContext'

export default function FavoritesPage() {
  const { user } = useAuth()
  const [items, setItems] = useState<Dataset[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    favoriteApi.list().then(setItems).catch(() => {}).finally(() => setLoading(false))
  }, [])

  const cards = items.map((ds) => ({
    id: ds.id, title: ds.title, category: ds.category, format: ds.format,
    seller: 'Seller', rows: ds.row_count?.toLocaleString() ?? '—',
    columns: ds.column_count ?? 0, size: formatBytes(ds.file_size_bytes ?? 0),
    quality: ds.quality_score ?? 0, price: ds.price, rating: ds.average_rating ?? 4.5,
    sales: ds.download_count ?? 0, verified: ds.status === 'published' || ds.status === 'verified',
    piiRiskLevel: ds.pii_risk_level, licenseType: ds.license_type, status: ds.status,
  }))

  return (
    <div className="min-h-screen" style={{ background: 'var(--bg-primary)' }}>
      <Navbar />

      <main className="pt-[72px]">
        <div className="sticky top-[72px] z-30 px-8 py-4"
          style={{ background: 'rgba(10,14,26,0.95)', backdropFilter: 'blur(20px)', borderBottom: '1px solid var(--border)' }}>
          <h1 className="font-syne font-bold text-xl text-white flex items-center gap-2">
            <Heart size={18} className="fill-current" style={{ color: '#F5A623' }} /> Favourites
          </h1>
          <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>Datasets you saved for later</p>
        </div>

        <div className="p-8">
          {loading ? (
            <div className="flex justify-center py-16"><Loader2 size={28} className="animate-spin" style={{ color: 'var(--accent-blue)' }} /></div>
          ) : items.length === 0 ? (
            <div className="card text-center py-16 max-w-lg mx-auto">
              <div className="w-14 h-14 rounded-2xl flex items-center justify-center mx-auto mb-4"
                style={{ background: 'rgba(245,166,35,0.14)' }}>
                <Heart size={26} style={{ color: '#F5A623' }} />
              </div>
              <p className="font-syne font-semibold text-white mb-1">No favourites yet</p>
              <p className="text-sm mb-5" style={{ color: 'var(--text-secondary)' }}>
                Tap the heart on any dataset to save it here for later.
              </p>
              <Link href="/browse" className="btn-primary inline-flex justify-center"><Search size={15} /> Browse datasets</Link>
            </div>
          ) : (
            <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-5">
              {cards.map((ds) => <DatasetCard key={ds.id} {...ds} />)}
            </div>
          )}
        </div>
      </main>
    </div>
  )
}
