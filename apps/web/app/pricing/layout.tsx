import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Pricing | datrust',
  description: 'Free to browse, free to list. datrust takes 10 percent only when a dataset sells. See what you would earn with the calculator.',
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
