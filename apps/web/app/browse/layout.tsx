import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Browse verified datasets | datrust',
  description: 'Every dataset is quality-scored from 0 to 100 and scanned for personal data before it is listed. Filter by category, format and price.',
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
