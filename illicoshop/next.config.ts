import type { NextConfig } from 'next';

const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  // "no-referrer" : le jeton secret du lien de suivi ne fuit jamais vers un site tiers.
  { key: 'Referrer-Policy', value: 'no-referrer' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=()' },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Dépôt des pièces du dossier (4 Mo max par fichier) via les Server Actions.
  experimental: { serverActions: { bodySizeLimit: '5mb' } },
  images: {
    formats: ['image/avif', 'image/webp'],
    // Seules les photos locales et Wikimedia Commons sont autorisées.
    remotePatterns: [{ protocol: 'https', hostname: 'upload.wikimedia.org' }],
  },
  // Anciennes adresses → nouvelles adresses (redirection permanente, le référencement acquis est conservé).
  async redirects() {
    return [
      ['/location-fourgon', '/location-fourgon-toulouse'],
      ['/location-camion-hayon', '/location-camion-hayon-toulouse'],
      ['/location-camion', '/location-camion-toulouse'],
      ['/location-utilitaire-demenagement', '/location-utilitaire-demenagement-toulouse'],
    ].map(([source, destination]) => ({ source, destination, permanent: true }));
  },
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
};

export default nextConfig;
