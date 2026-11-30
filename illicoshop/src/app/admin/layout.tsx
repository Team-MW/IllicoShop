import { ClerkProvider } from '@clerk/nextjs';
import { frFR } from '@clerk/localizations';
import { headers } from 'next/headers';
import { clerkEnabled } from '@/lib/config';

/** Clerk n'est chargé que dans l'espace agence : le site public n'embarque aucun script de connexion. */
export default async function AdminRootLayout({ children }: { children: React.ReactNode }) {
  if (!clerkEnabled()) return children;
  const nonce = (await headers()).get('x-nonce') ?? undefined;
  return (
    <ClerkProvider localization={frFR} nonce={nonce} signInUrl="/admin/connexion" afterSignOutUrl="/admin/connexion" signInFallbackRedirectUrl="/admin">
      {children}
    </ClerkProvider>
  );
}
