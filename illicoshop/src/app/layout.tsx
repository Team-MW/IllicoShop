import type { Metadata, Viewport } from 'next';
import { Bricolage_Grotesque, Inter } from 'next/font/google';
import { getConfig } from '@/lib/config';
import './globals.css';

const body = Inter({ subsets: ['latin'], variable: '--ff-body', display: 'swap' });
const display = Bricolage_Grotesque({ subsets: ['latin'], variable: '--ff-display', display: 'swap' });

// Les pages lisent la base à chaque requête (disponibilités, tarifs, réglages).
export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  metadataBase: new URL(getConfig().publicUrl),
  title: { default: 'Location d’utilitaires à Colomiers, près de Toulouse | IllicoShop', template: '%s | IllicoShop' },
  description: 'Location de fourgons, de camions avec hayon et de camions porteurs à Colomiers, près de Toulouse. Réservation en ligne, prix total affiché avant de réserver.',
  keywords: ['location utilitaire Colomiers', 'location fourgon Toulouse', 'location camion Colomiers', 'location camion hayon', 'location utilitaire déménagement', 'location camion Toulouse'],
  category: 'Location de véhicules utilitaires',
  formatDetection: { telephone: true, address: true },
  applicationName: 'IllicoShop',
  openGraph: { type: 'website', locale: 'fr_FR', siteName: 'IllicoShop' },
  twitter: { card: 'summary_large_image' },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, 'max-image-preview': 'large', 'max-snippet': -1 } },
};

export const viewport: Viewport = { themeColor: '#0c1222' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" className={`${body.variable} ${display.variable}`}>
      <body className="min-h-dvh font-sans">{children}</body>
    </html>
  );
}
