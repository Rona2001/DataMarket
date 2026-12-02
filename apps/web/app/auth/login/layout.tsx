import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Sign in | datrust',
  description: 'Sign in to your datrust account to manage your datasets, purchases and alerts.',
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
