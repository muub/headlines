import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import { Libre_Caslon_Text, UnifrakturMaguntia } from 'next/font/google'
import './globals.css'

const caslon = Libre_Caslon_Text({
  subsets: ['latin'],
  weight: ['400', '700'],
  style: ['normal', 'italic'],
  variable: '--font-caslon',
})

const fraktur = UnifrakturMaguntia({
  subsets: ['latin'],
  weight: '400',
  variable: '--font-fraktur',
})

export const metadata: Metadata = {
  title: 'Headlines — News, Plainly Stated',
  description:
    'Headlines is a news reading app that rewrites clickbait into informative old-school broadsheet headlines and aggregates coverage across multiple outlets. Made by Matthew Boatman.',
  generator: 'v0.app',
}

export const viewport: Viewport = {
  colorScheme: 'light',
  themeColor: '#f2eee3',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" className={`bg-background ${caslon.variable} ${fraktur.variable}`}>
      <body className="font-serif antialiased">
        {children}
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
