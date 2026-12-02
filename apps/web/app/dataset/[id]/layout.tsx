import type { Metadata } from 'next'

const API = process.env.NEXT_PUBLIC_API_URL ?? 'https://datamarket-6j7p.onrender.com'

/* Per-dataset title and description so shared links preview properly.
   Falls back to a generic title if the API is unreachable, so a cold
   backend can never break the page render. */
export async function generateMetadata({ params }: { params: { id: string } }): Promise<Metadata> {
  try {
    const res = await fetch(`${API}/api/v1/datasets/${params.id}`, { next: { revalidate: 300 } })
    if (!res.ok) throw new Error(String(res.status))
    const ds = await res.json()

    const price = ds.price === 0 ? 'Free' : `€${ds.price}`
    const score = ds.quality_score ? `Quality score ${Math.round(ds.quality_score)} out of 100. ` : ''
    const rows = ds.row_count ? `${ds.row_count.toLocaleString('en-GB')} rows, ` : ''

    return {
      title: `${ds.title} | datrust`,
      description: `${score}${rows}${ds.format?.toUpperCase() ?? ''} dataset in ${ds.category ?? 'the marketplace'}. ${price}. Verified and scanned for personal data before listing.`.slice(0, 300),
    }
  } catch {
    return {
      title: 'Dataset | datrust',
      description: 'A verified, quality-scored and PII-scanned dataset on datrust.',
    }
  }
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
