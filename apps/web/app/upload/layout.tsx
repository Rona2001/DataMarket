import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'List a dataset | datrust',
  description: 'Upload a dataset, get it scored and PII-scanned automatically, and keep 90 percent of every sale. Listing is free.',
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
