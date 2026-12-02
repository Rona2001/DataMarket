import type { Metadata } from 'next'
import './globals.css'
import { AuthProvider } from '@/context/AuthContext'
import AiCorner from '@/components/ui/AiCorner'

export const metadata: Metadata = {
  title: {
    default: 'datrust | Buy data you can trust',
    template: '%s',
  },
  description: 'The RGPD-compliant marketplace for verified datasets. Quality-scored, PII-scanned, escrow-protected.',
  icons: { icon: '/icon.svg' },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="font-dm antialiased">
        <AuthProvider>
          {children}
          <AiCorner />
        </AuthProvider>
      </body>
    </html>
  )
}
