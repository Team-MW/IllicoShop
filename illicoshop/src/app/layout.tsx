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
  title: { default: 'IllicoShop — Location d’utilitaires à Colomiers (Toulouse)', template: '%s · IllicoShop' },
  description: 'Location de fourgons, camions avec hayon et remorques à Colomiers, près de Toulouse. Réservation en ligne, prix total affiché avant de réserver.',
  applicationName: 'IllicoShop',
  openGraph: { type: 'website', locale: 'fr_FR', siteName: 'IllicoShop' },
};

export const viewport: Viewport = { themeColor: '#0c1222' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" className={`${body.variable} ${display.variable}`}>
      <body className="min-h-dvh font-sans">{children}</body>
    </html>
  );
}
