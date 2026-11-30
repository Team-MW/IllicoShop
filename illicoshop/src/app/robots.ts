import type { MetadataRoute } from 'next';
import { getConfig } from '@/lib/config';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: ['/admin', '/suivi', '/paiement', '/reservation', '/api'] }],
    sitemap: `${getConfig().publicUrl}/sitemap.xml`,
  };
}
