import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Your saved datasets | datrust',
  description: 'The datasets you have bookmarked on datrust.',
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
