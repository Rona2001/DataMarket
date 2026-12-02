import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Create an account | datrust',
  description: 'Create a free datrust account to buy verified datasets or list your own.',
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
