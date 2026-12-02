'use client'
import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import { ShieldCheck, Loader2, AlertCircle, Globe, Calendar, Package, Star, Download } from 'lucide-react'
import Navbar from '@/components/layout/Navbar'
import DatasetCard from '@/components/ui/DatasetCard'
import { sellerApi, SellerProfile, Dataset, formatBytes, getApiError } from '@/lib/services'
import { qualityColor, qualityGrade } from '@/lib/quality'

function toCardProps(ds: Dataset, seller: string) {
  return {
    id: ds.id, title: ds.title, category: ds.category, format: ds.format ?? '',
    seller, rows: ds.row_count ? ds.row_count.toLocaleString() : '—',
    columns: ds.column_count ?? 0, size: formatBytes(ds.file_size_bytes),
    quality: ds.quality_score ?? 0, price: ds.price, rating: 4.5, sales: ds.purchase_count ?? 0,
    verified: ds.status === 'verified' || ds.status === 'published',
    piiRiskLevel: ds.pii_risk_level, licenseType: ds.license_type, status: ds.status,
  }
}

export default function SellerProfilePage() {
  const params = useParams()
  const id = String(params.id)
  const [profile, setProfile] = useState<SellerProfile | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!id) return
    sellerApi.getProfile(id)
      .then(setProfile)
      .catch((err) => setError(getApiError(err)))
      .finally(() => setLoading(false))
  }, [id])

  const affiliation = profile
    ? [profile.role === 'both' ? 'Seller' : profile.role.charAt(0).toUpperCase() + profile.role.slice(1), profile.organization]
        .filter(Boolean).join(' · ')
    : ''

  return (
    <div className="min-h-screen" style={{ background: 'var(--bg-primary)' }}>
      <Navbar />
      <main className="max-w-5xl mx-auto px-6 pt-28 pb-20">
        {loading ? (
          <div className="flex justify-center py-20"><Loader2 size={30} className="animate-spin" style={{ color: 'var(--accent-blue)' }} /></div>
        ) : error || !profile ? (
          <div className="text-center py-16">
            <AlertCircle size={26} className="mx-auto mb-3" style={{ color: 'var(--danger)' }} />
            <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>{error ?? 'Seller not found'}</p>
          </div>
        ) : (
          <>
            {/* Header */}
            <div className="card mb-6">
              <div className="flex items-start gap-5 flex-wrap">
                <div className="w-16 h-16 rounded-2xl flex items-center justify-center font-syne font-bold text-2xl text-white flex-shrink-0"
                  style={{ background: 'var(--accent-gradient)' }}>
                  {profile.full_name?.[0] ?? 'S'}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h1 className="font-syne font-bold text-2xl text-white">{profile.full_name}</h1>
                    <ShieldCheck size={18} style={{ color: 'var(--accent-blue)' }} />
                    {profile.is_premium && <span className="badge badge-amber">⭐ Premium</span>}
                  </div>
                  {affiliation && <p className="text-sm font-dm mt-1" style={{ color: 'var(--text-secondary)' }}>{affiliation}</p>}
                  <div className="flex items-center gap-4 mt-2 flex-wrap text-xs font-dm" style={{ color: 'var(--text-muted)' }}>
                    <span className="flex items-center gap-1.5"><Calendar size={12} /> Member since {new Date(profile.created_at).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' })}</span>
                    {profile.website && (
                      <a href={profile.website} target="_blank" rel="noopener" className="flex items-center gap-1.5" style={{ color: 'var(--accent-blue)' }}>
                        <Globe size={12} /> Website
                      </a>
                    )}
                  </div>
                  {profile.bio && <p className="text-sm mt-3 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>{profile.bio}</p>}
                </div>
              </div>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
              {[
                { icon: Package, label: 'Datasets', value: String(profile.dataset_count), color: 'var(--accent-blue)' },
                {
                  icon: ShieldCheck, label: 'Avg Quality',
                  value: profile.avg_quality_score != null ? `${qualityGrade(profile.avg_quality_score)} · ${profile.avg_quality_score}` : '—',
                  color: profile.avg_quality_score != null ? qualityColor(profile.avg_quality_score) : 'var(--text-muted)',
                },
                { icon: Download, label: 'Total Sales', value: String(profile.total_sales), color: '#10B981' },
                { icon: Star, label: 'Avg Rating', value: profile.avg_rating != null ? profile.avg_rating.toFixed(1) : '—', color: '#F59E0B' },
              ].map(({ icon: Icon, label, value, color }) => (
                <div key={label} className="card text-center p-4">
                  <Icon size={18} className="mx-auto mb-2" style={{ color }} />
                  <p className="font-syne font-bold text-xl" style={{ color }}>{value}</p>
                  <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>{label}</p>
                </div>
              ))}
            </div>

            {/* Datasets */}
            <h2 className="font-syne font-semibold text-white text-lg mb-4">Published datasets</h2>
            {profile.datasets.length === 0 ? (
              <div className="card text-center py-12">
                <Package size={28} className="mx-auto mb-2" style={{ color: 'var(--text-muted)' }} />
                <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>No published datasets yet.</p>
              </div>
            ) : (
              <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-5">
                {profile.datasets.map((ds) => <DatasetCard key={ds.id} {...toCardProps(ds, profile.full_name)} />)}
              </div>
            )}
          </>
        )}
      </main>
    </div>
  )
}
