import type { Metadata } from 'next';
import '../styles/globals.css';
import { AppShell } from '../components/AppShell';
import { ThemeProvider } from '../components/ThemeProvider';

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://salamanda.vercel.app').replace(/\/$/, '');

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  alternates: { canonical: '/' },
  title: 'Salamanda | Free Kenya Real-Economy, Yields & Gazette Dispatch',
  description:
    'Free source-cited Kenyan public intelligence newspaper covering Kenya Gazette notices (auctions, winding-up, receiverships, estates), CBK Treasury Bills, IFBs, CMA MMF yields, NSE dividends, and corporate failure autopsies.',
  robots: { index: true, follow: true },
  openGraph: {
    type: 'website',
    locale: 'en_KE',
    url: SITE_URL,
    siteName: 'Salamanda — Kenya Real-Economy & Gazette Dispatch',
    title: 'Salamanda | Free Kenya Real-Economy, Yields & Gazette Dispatch',
    description:
      'Kenya Gazette auctions & insolvencies, CBK T-Bills & IFBs, CMA MMF rates, and corporate autopsies — free public edition.',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <ThemeProvider>
          <AppShell>{children}</AppShell>
        </ThemeProvider>
      </body>
    </html>
  );
}

