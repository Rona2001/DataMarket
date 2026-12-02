import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'About datrust | Data you can trust',
  description: 'Why we built a marketplace where compliance is the architecture and not an afterthought. Verified, scored and PII-scanned datasets.',
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
