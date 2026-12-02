import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Contact datrust',
  description: 'Questions about a dataset, a purchase or selling your own data. Reach the datrust team directly.',
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
