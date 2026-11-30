import type { MetadataRoute } from 'next';
import { getConfig } from '@/lib/config';
import { getStore } from '@/lib/db';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = getConfig().publicUrl;
  const pages = ['', '/catalogue', '/remorques', '/avec-chauffeur', '/agence', '/faq', '/conditions', '/confidentialite', '/mentions-legales'];
  // Seuls les véhicules publiés sont exposés.
  const vehicles = (await getStore().read()).vehicles.filter((v) => v.status === 'publie').map((v) => `/vehicule/${v.id}`);
  return [...pages, ...vehicles].map((p) => ({ url: `${base}${p}`, changeFrequency: 'weekly' as const }));
}
