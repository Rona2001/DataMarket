import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Dataset requests | datrust',
  description: 'Cannot find the data you need? Post a request and let verified sellers tell you what they have.',
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
