import { SignIn } from '@clerk/nextjs';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { ActionForm, SubmitButton } from '@/components/forms';
import { Logo } from '@/components/SiteChrome';
import { loginAction } from '../actions';
import { getAuthState } from '@/lib/auth';
import { DEMO_ADMIN, clerkEnabled, demoAccountActive } from '@/lib/config';

export const metadata: Metadata = { title: 'Connexion — Espace agence', robots: { index: false, follow: false } };

export default async function LoginPage() {
  const { user, pendingEmail } = await getAuthState();
  if (user) redirect('/admin');
  if (pendingEmail) redirect('/admin/acces-refuse');
  const demo = demoAccountActive();

  if (clerkEnabled()) {
    return (
      <main className="on-dark flex min-h-dvh flex-col items-center justify-center gap-6 bg-ink px-4 py-10">
        <Logo className="text-white" />
        {/* Un seul écran pour se connecter ou créer son compte. Créer un compte ne donne aucun accès :
            il faut ensuite qu'un administrateur attribue un rôle (ou être l'adresse ADMIN_EMAIL). */}
        <SignIn routing="hash" withSignUp forceRedirectUrl="/admin" signUpForceRedirectUrl="/admin" appearance={{ variables: { colorPrimary: '#0c1222', borderRadius: '0.75rem' } }} />
        <p className="max-w-sm text-center text-xs leading-relaxed text-white/50">Accès réservé au personnel de l’agence. Un nouveau compte n’a accès à rien tant qu’un administrateur ne lui a pas attribué de rôle.</p>
      </main>
    );
  }

  return (
    <main className="on-dark flex min-h-dvh items-center justify-center bg-ink px-4 py-10">
      <div className="w-full max-w-sm">
        <Logo className="text-white" />
        <div className="card mt-6 p-7">
          <h1 className="text-2xl font-extrabold">Espace agence</h1>
          <p className="mt-1 mb-5 text-sm text-muted">Connectez-vous pour gérer les réservations.</p>
          <ActionForm action={loginAction} className="space-y-4">
            <div>
              <label className="label" htmlFor="email">
                E-mail
              </label>
              <input id="email" name="email" type="email" className="input" required autoComplete="username" defaultValue={demo ? DEMO_ADMIN.email : ''} />
            </div>
            <div>
              <label className="label" htmlFor="password">
                Mot de passe
              </label>
              <input id="password" name="password" type="password" className="input" required autoComplete="current-password" />
            </div>
            <SubmitButton className="btn btn-dark w-full">Se connecter</SubmitButton>
          </ActionForm>
          {demo && (
            <p className="mt-5 rounded-xl bg-amber-50 px-3.5 py-3 text-xs leading-relaxed text-amber-950">
              <strong>Mode démonstration.</strong> Compte de démo : <code>{DEMO_ADMIN.email}</code> / <code>{DEMO_ADMIN.password}</code>. Ce compte n’existe pas en production.
            </p>
          )}
        </div>
      </div>
    </main>
  );
}
