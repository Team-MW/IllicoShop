import type { Metadata } from 'next';

export const SITE_NAME = 'IllicoShop';

/**
 * Métadonnées d'une page publique : titre, description, adresse canonique et aperçus de partage.
 * L'adresse canonique ignore les paramètres de recherche (dates, filtres) : une seule adresse
 * par page est proposée aux moteurs de recherche.
 */
export function pageMeta({ title, description, path, image = '/opengraph-image', index = true, absoluteTitle = false }: { title: string; description: string; path: string; image?: string; index?: boolean; absoluteTitle?: boolean }): Metadata {
  return {
    // Le nom du site est ajouté automatiquement au titre, sauf si la page fournit son titre complet.
    title: absoluteTitle ? { absolute: title } : title,
    description,
    alternates: { canonical: path },
    robots: index ? undefined : { index: false, follow: true },
    openGraph: { type: 'website', locale: 'fr_FR', siteName: SITE_NAME, title, description, url: path, images: [{ url: image }] },
    twitter: { card: 'summary_large_image', title, description, images: [image] },
  };
}
