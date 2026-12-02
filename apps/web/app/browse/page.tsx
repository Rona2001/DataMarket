'use client'
import { useState, useEffect } from 'react'
import { Search, SlidersHorizontal, Grid3X3, List, ChevronLeft, ChevronRight, X, Loader2 } from 'lucide-react'
import Navbar from '@/components/layout/Navbar'
import DatasetCard from '@/components/ui/DatasetCard'
import NotifyMeButton from '@/components/ui/NotifyMeButton'
import { useDatasets } from '@/hooks/useApi'
import { Dataset, formatBytes } from '@/lib/services'

const CATEGORIES = ['Finance', 'Healthcare', 'E-Commerce', 'Climate', 'Transport', 'Social', 'Government', 'Real Estate', 'Environment']
const FORMATS = ['CSV', 'JSON', 'Parquet', 'Excel', 'XML']

function toCardProps(ds: Dataset) {
  return {
    id: ds.id,
    title: ds.title,
    category: ds.category,
    format: ds.format,
    seller: ds.seller_name ?? 'Unknown',
    rows: ds.row_count ? ds.row_count.toLocaleString() : '—',
    columns: ds.column_count ?? 0,
    size: formatBytes(ds.file_size_bytes),
    quality: ds.quality_score ?? 0,
    price: ds.price,
    rating: 4.5,
    sales: ds.purchase_count,
    verified: ds.status === 'verified' || ds.status === 'published',
    piiRiskLevel: ds.pii_risk_level,
    licenseType: ds.license_type,
    status: ds.status,
  }
}

export default function BrowsePage() {
  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [selectedCat, setSelectedCat] = useState('')
  const [freeOnly, setFreeOnly] = useState(false)
  const [maxPrice, setMaxPrice] = useState(500)
  const [gridView, setGridView] = useState(true)
  const [page, setPage] = useState(1)
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false)

  // Debounce search
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 400)
    return () => clearTimeout(t)
  }, [search])

  const { data, loading, error } = useDatasets({
    page,
    search: debouncedSearch || undefined,
    category: selectedCat || undefined,
    max_price: freeOnly ? 0 : maxPrice < 500 ? maxPrice : undefined,
    free_only: freeOnly,
  })

  // Price anchoring: buyers land here with no idea whether this is a €30 or a €3,000
  // marketplace. Derive the range from the listings actually on screen, and fall back
  // to indicative bands while the catalogue is still small.
  const shownPrices = (data?.items ?? []).map((d) => d.price).filter((p) => p > 0).sort((a, b) => a - b)
  const freeCount = (data?.items ?? []).filter((d) => d.price === 0).length
  const priceLow = shownPrices[0]
  const priceHigh = shownPrices[shownPrices.length - 1]
  const priceMid = shownPrices[Math.floor(shownPrices.length / 2)]

  const Filters = () => (
    <div className="flex flex-col gap-6">
      <div className="relative">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-muted)' }} />
        <input type="text" placeholder="Search datasets..." value={search}
          onChange={(e) => setSearch(e.target.value)} className="input pl-10" />
      </div>

      <div>
        <h4 className="font-syne font-semibold text-sm text-white mb-3">Category</h4>
        <div className="flex flex-col gap-2">
          {CATEGORIES.map((cat) => (
            <label key={cat} className="flex items-center gap-2.5 cursor-pointer group" onClick={() => setSelectedCat(selectedCat === cat ? '' : cat)}>
              <div className="w-4 h-4 rounded flex items-center justify-center flex-shrink-0 transition-all"
                style={{ background: selectedCat === cat ? 'var(--accent-blue)' : 'transparent', border: `2px solid ${selectedCat === cat ? 'var(--accent-blue)' : 'var(--border)'}` }}>
                {selectedCat === cat && <X size={10} className="text-white" />}
              </div>
              <span className="text-sm font-dm transition-colors group-hover:text-white"
                style={{ color: selectedCat === cat ? 'var(--text-primary)' : 'var(--text-secondary)' }}>{cat}</span>
            </label>
          ))}
        </div>
      </div>

      <div>
        <h4 className="font-syne font-semibold text-sm text-white mb-3">Max Price</h4>
        <div className="flex items-center gap-3">
          <span className="text-xs font-mono" style={{ color: 'var(--text-muted)' }}>€0</span>
          <input type="range" min={0} max={500} value={maxPrice}
            onChange={(e) => setMaxPrice(parseInt(e.target.value))} className="flex-1 accent-blue-500" />
          <span className="text-xs font-mono" style={{ color: 'var(--accent-blue)' }}>€{maxPrice}</span>
        </div>

        <div className="mt-3 p-3 rounded-xl" style={{ background: 'var(--bg-primary)', border: '1px solid var(--border)' }}>
          {shownPrices.length > 0 ? (
            <>
              <p className="text-xs font-dm mb-1.5" style={{ color: 'var(--text-muted)' }}>Prices in these results</p>
              <p className="font-mono text-sm" style={{ color: 'var(--text-primary)' }}>
                €{priceLow} to €{priceHigh}
              </p>
              <p className="text-xs font-dm mt-1" style={{ color: 'var(--text-muted)' }}>
                Typical around €{priceMid}
                {freeCount > 0 && `, plus ${freeCount} free`}
              </p>
            </>
          ) : (
            <>
              <p className="text-xs font-dm mb-2" style={{ color: 'var(--text-muted)' }}>What datasets usually cost</p>
              <ul className="space-y-1.5">
                {[
                  ['Free', 'Open and community datasets'],
                  ['€20 to €80', 'Single-source, a few thousand rows'],
                  ['€100 to €400', 'Enriched or multi-source, cleaned'],
                ].map(([band, what]) => (
                  <li key={band} className="flex items-baseline gap-2">
                    <span className="font-mono text-xs whitespace-nowrap" style={{ color: 'var(--accent-blue)' }}>{band}</span>
                    <span className="text-xs font-dm" style={{ color: 'var(--text-muted)' }}>{what}</span>
                  </li>
                ))}
              </ul>
              <p className="text-[11px] font-dm mt-2" style={{ color: 'var(--text-muted)' }}>Indicative while the catalogue grows.</p>
            </>
          )}
        </div>
      </div>

      <label className="flex items-center justify-between cursor-pointer">
        <span className="text-sm font-dm" style={{ color: 'var(--text-secondary)' }}>Free only</span>
        <div onClick={() => setFreeOnly(!freeOnly)}
          className="w-10 h-5 rounded-full relative cursor-pointer transition-all"
          style={{ background: freeOnly ? 'var(--accent-blue)' : 'var(--border)' }}>
          <div className="absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all"
            style={{ left: freeOnly ? '22px' : '2px' }} />
        </div>
      </label>

      {(selectedCat || freeOnly) && (
        <button className="btn-ghost text-sm w-full justify-center" style={{ color: 'var(--accent-blue)' }}
          onClick={() => { setSelectedCat(''); setFreeOnly(false); setMaxPrice(500) }}>
          Reset filters
        </button>
      )}
    </div>
  )

  return (
    <main style={{ background: 'var(--bg-primary)', minHeight: '100vh' }}>
      <Navbar />
      <div className="pt-24 pb-8" style={{ background: 'var(--bg-secondary)', borderBottom: '1px solid var(--border)' }}>
        <div className="max-w-7xl mx-auto px-6">
          <h1 className="font-syne font-bold text-3xl text-white mb-2">Browse Marketplace</h1>
          <p style={{ color: 'var(--text-secondary)' }}>Discover verified, GDPR-compliant datasets</p>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 py-8">
        <div className="flex gap-8">
          <aside className="hidden lg:block w-64 flex-shrink-0">
            <div className="sticky top-24"><Filters /></div>
          </aside>

          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between mb-6 flex-wrap gap-4">
              <div className="flex items-center gap-3">
                <span className="font-syne font-semibold text-white">{data?.total?.toLocaleString() ?? '—'}</span>
                <span className="text-sm" style={{ color: 'var(--text-secondary)' }}>datasets found</span>
                <button className="lg:hidden btn-secondary text-xs py-2 px-3" onClick={() => setMobileFiltersOpen(true)}>
                  <SlidersHorizontal size={14} /> Filters
                </button>
              </div>
              <div className="flex items-center gap-3">
                {selectedCat && <NotifyMeButton category={selectedCat} />}
                <div className="flex items-center gap-1 p-1 rounded-lg" style={{ background: 'var(--bg-card)', border: '1px solid var(--border)' }}>
                  <button onClick={() => setGridView(true)} className="p-1.5 rounded"
                    style={{ background: gridView ? 'rgba(79,110,247,0.2)' : 'transparent' }}>
                    <Grid3X3 size={16} style={{ color: gridView ? 'var(--accent-blue)' : 'var(--text-muted)' }} />
                  </button>
                  <button onClick={() => setGridView(false)} className="p-1.5 rounded"
                    style={{ background: !gridView ? 'rgba(79,110,247,0.2)' : 'transparent' }}>
                    <List size={16} style={{ color: !gridView ? 'var(--accent-blue)' : 'var(--text-muted)' }} />
                  </button>
                </div>
              </div>
            </div>

            {loading ? (
              <div className="flex items-center justify-center py-24">
                <Loader2 size={32} className="animate-spin" style={{ color: 'var(--accent-blue)' }} />
              </div>
            ) : error ? (
              <div className="text-center py-24">
                <p className="text-red-400 mb-2">{error}</p>
                <p className="text-sm" style={{ color: 'var(--text-muted)' }}>Is the backend running?</p>
              </div>
            ) : !data?.items?.length ? (
              <div className="text-center py-24">
                <div className="text-6xl mb-4">🔍</div>
                <h3 className="font-syne font-semibold text-xl text-white mb-2">No datasets found</h3>
                <p style={{ color: 'var(--text-secondary)' }}>Try adjusting your filters</p>
              </div>
            ) : (
              <div className={gridView ? 'grid md:grid-cols-2 xl:grid-cols-3 gap-5' : 'flex flex-col gap-4'}>
                {data.items.map((ds) => <DatasetCard key={ds.id} {...toCardProps(ds)} />)}
              </div>
            )}

            {data && data.pages > 1 && (
              <div className="flex items-center justify-center gap-2 mt-10">
                <button className="btn-ghost p-2" onClick={() => setPage(Math.max(1, page - 1))} disabled={page === 1}>
                  <ChevronLeft size={18} />
                </button>
                {Array.from({ length: Math.min(data.pages, 7) }, (_, i) => i + 1).map((p) => (
                  <button key={p} onClick={() => setPage(p)}
                    className="w-9 h-9 rounded-lg text-sm font-mono font-medium transition-all"
                    style={{
                      background: p === page ? 'var(--accent-blue)' : 'var(--bg-card)',
                      color: p === page ? 'white' : 'var(--text-secondary)',
                      border: p === page ? 'none' : '1px solid var(--border)',
                    }}>{p}</button>
                ))}
                <button className="btn-ghost p-2" onClick={() => setPage(Math.min(data.pages, page + 1))} disabled={page === data.pages}>
                  <ChevronRight size={18} />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {mobileFiltersOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/60" onClick={() => setMobileFiltersOpen(false)} />
          <div className="absolute right-0 top-0 bottom-0 w-80 overflow-y-auto p-6" style={{ background: 'var(--bg-secondary)' }}>
            <div className="flex items-center justify-between mb-6">
              <h3 className="font-syne font-bold text-white">Filters</h3>
              <button onClick={() => setMobileFiltersOpen(false)}><X size={20} className="text-white" /></button>
            </div>
            <Filters />
          </div>
        </div>
      )}
    </main>
  )
}
