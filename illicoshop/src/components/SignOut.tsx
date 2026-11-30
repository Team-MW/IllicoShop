'use client';

import { SignOutButton } from '@clerk/nextjs';

export function ClerkSignOut({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <SignOutButton redirectUrl="/admin/connexion">
      <button type="button" className={className}>
        {children}
      </button>
    </SignOutButton>
  );
}
