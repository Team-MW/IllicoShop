import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'IllicoShop — Location d’utilitaires',
    short_name: 'IllicoShop',
    description: 'Location de véhicules utilitaires à Toulouse.',
    start_url: '/',
    display: 'standalone',
    lang: 'fr',
    background_color: '#f5f6f1',
    theme_color: '#0c1222',
    icons: [
      { src: '/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
      { src: '/brand/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/brand/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/brand/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
