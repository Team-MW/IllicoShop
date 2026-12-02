import { clerkMiddleware } from '@clerk/nextjs/server';
import { NextRequest, NextResponse, type NextFetchEvent } from 'next/server';
import { clerkEnabled, clerkFrontendHost } from '@/lib/config';

/**
 * CSP stricte avec nonce par requête : aucun script inline non signé.
 * Images : site + Wikimedia Commons. La saisie de carte se fait chez Stripe (redirection).
 * Seul l'espace agence charge Clerk : ses domaines ne sont autorisés que sous /admin,
 * le site public garde la politique la plus stricte.
 */
function withCsp(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString('base64');
  const isDev = process.env.NODE_ENV === 'development';
  const clerk = clerkEnabled() && request.nextUrl.pathname.startsWith('/admin') ? clerkFrontendHost() : null;
  const csp = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ''}${clerk ? ` https://${clerk} https://challenges.cloudflare.com` : ''}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob: https://upload.wikimedia.org${clerk ? ' https://img.clerk.com' : ''}`,
    "font-src 'self'",
    `connect-src 'self' https://data.geopf.fr${isDev ? ' ws: wss:' : ''}${clerk ? ` https://${clerk} https://clerk-telemetry.com https://*.clerk.com https://*.clerk.com:*` : ''}`,
    ...(clerk ? ["worker-src 'self' blob:", 'frame-src https://challenges.cloudflare.com'] : []),
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self' https://checkout.stripe.com",
    "frame-ancestors 'none'",
  ].join('; ');

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-nonce', nonce);
  requestHeaders.set('Content-Security-Policy', csp);
  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set('Content-Security-Policy', csp);
  return response;
}

// Clerk n'intervient que sous /admin, et seulement si ses clés sont définies : le site public n'en porte
// aucune trace. Il ne décide de rien ici : l'accès est vérifié côté serveur, page par page et action par
// action (voir lib/auth.ts).
const clerkHandler = clerkMiddleware((_auth, request) => withCsp(request));

export function proxy(request: NextRequest, event: NextFetchEvent) {
  return clerkEnabled() && request.nextUrl.pathname.startsWith('/admin') ? clerkHandler(request, event) : withCsp(request);
}

export const config = {
  matcher: [
    // Espace agence : toujours (y compris les préchargements), Clerk doit voir chaque requête.
    '/admin/:path*',
    {
      source: '/((?!api|admin|_next/static|_next/image|favicon.ico|vehicles/).*)',
      missing: [
        { type: 'header', key: 'next-router-prefetch' },
        { type: 'header', key: 'purpose', value: 'prefetch' },
      ],
    },
  ],
};
