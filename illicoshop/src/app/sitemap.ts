import type { MetadataRoute } from 'next';
import { GUIDE_PAGES, RENTAL_PAGES } from '@/content/links';
import { getConfig } from '@/lib/config';
import { getStore } from '@/lib/db';

export const dynamic = 'force-dynamic';

/** Plan du site pour les moteurs de recherche : uniquement les pages publiques et les véhicules publiés. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = getConfig().publicUrl;
  const db = await getStore().read();
  const published = db.vehicles.filter((v) => v.status === 'publie');
  const now = new Date();
  const page = (path: string, priority: number, changeFrequency: 'daily' | 'weekly' | 'monthly' = 'weekly') => ({ url: `${base}${path}`, lastModified: now, changeFrequency, priority });
  return [
    page('', 1, 'daily'),
    page('/catalogue', 0.9, 'daily'),
    ...RENTAL_PAGES.map((p) => page(p.href, 0.8)),
    ...published.map((v) => page(`/vehicule/${v.id}`, 0.8)),
    page('/avec-chauffeur', 0.6),
    page('/agence', 0.7, 'monthly'),
    page('/guide', 0.6, 'monthly'),
    ...GUIDE_PAGES.map((g) => page(g.href, 0.6, 'monthly')),
    page('/faq', 0.5, 'monthly'),
    // Les remorques n'apparaissent que s'il y en a réellement à louer.
    ...(published.some((v) => v.category === 'remorque') ? [page('/remorques', 0.6)] : []),
  ];
}
