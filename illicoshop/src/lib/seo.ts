import type { Metadata } from 'next';

export const SITE_NAME = 'IllicoShop';

/**
 * Métadonnées d'une page publique : titre, description, adresse canonique et aperçus de partage.
 * L'adresse canonique ignore les paramètres de recherche (dates, filtres) : une seule adresse
 * par page est proposée aux moteurs de recherche.
 */
export function pageMeta({ title, description, path, image, index = true }: { title: string; description: string; path: string; image?: string; index?: boolean }): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    robots: index ? undefined : { index: false, follow: true },
    openGraph: { type: 'website', locale: 'fr_FR', siteName: SITE_NAME, title, description, url: path, ...(image ? { images: [{ url: image }] } : {}) },
    twitter: { card: 'summary_large_image', title, description, ...(image ? { images: [image] } : {}) },
  };
}
