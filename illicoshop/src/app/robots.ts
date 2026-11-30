import type { MetadataRoute } from 'next';
import { getConfig } from '@/lib/config';

// Généré à chaque requête : l'adresse du plan du site suit l'adresse publique réelle.
export const dynamic = 'force-dynamic';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: ['/admin', '/suivi', '/paiement', '/reservation', '/api'] }],
    sitemap: `${getConfig().publicUrl}/sitemap.xml`,
  };
}
