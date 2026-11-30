import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'IllicoShop — Location d’utilitaires',
    short_name: 'IllicoShop',
    description: 'Location de véhicules utilitaires à Colomiers.',
    start_url: '/',
    display: 'standalone',
    lang: 'fr',
    background_color: '#f5f6f1',
    theme_color: '#0c1222',
    icons: [{ src: '/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }],
  };
}
