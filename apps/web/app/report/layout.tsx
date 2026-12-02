import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Free dataset quality and PII report | datrust',
  description: 'Upload any CSV, JSON, Parquet or Excel file and get a quality score plus a personal data scan. No account needed and your file is never stored.',
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
