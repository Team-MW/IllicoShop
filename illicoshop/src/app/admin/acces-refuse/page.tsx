import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ClerkSignOut } from '@/components/SignOut';
import { logoutAction } from '../actions';
import { getAuthState } from '@/lib/auth';
import { clerkEnabled, getConfig } from '@/lib/config';
import { ROLE_LABEL } from '@/lib/format';

export default async function DeniedPage() {
  const { user, pendingEmail } = await getAuthState();
  if (!user && !pendingEmail) redirect('/admin/connexion');
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 px-6 text-center">
      <h1 className="text-3xl font-extrabold">{user ? 'Accès non autorisé' : 'Compte en attente'}</h1>
      <p className="max-w-md text-muted">
        {user ? (
          <>
            Votre rôle ({ROLE_LABEL[user.role]}) ne donne pas accès à cette page.
            {user.role === 'chauffeur' && ' L’espace dédié aux chauffeurs (missions) n’est pas encore disponible.'}
          </>
        ) : (
          <>
            Vous êtes connecté avec <strong className="text-ink">{pendingEmail}</strong>, mais aucun rôle ne vous a encore été attribué. Demandez à un administrateur de l’agence de vous donner accès.
          </>
        )}
      </p>
      {!user && !getConfig().adminEmail && (
        <p className="max-w-md rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-left text-sm text-amber-950">
          <strong>Configuration à terminer.</strong> Aucun premier administrateur n’est désigné. Le responsable du site doit ajouter la variable <code>ADMIN_EMAIL</code> (l’adresse e-mail de l’administrateur) chez l’hébergeur, puis
          redéployer : ce compte recevra alors le rôle administrateur à sa prochaine connexion.
        </p>
      )}
      <div className="flex gap-3">
        {user && user.role !== 'chauffeur' && (
          <Link href="/admin" className="btn btn-dark">
            Tableau de bord
          </Link>
        )}
        {clerkEnabled() ? (
          <ClerkSignOut className="btn btn-outline">Se déconnecter</ClerkSignOut>
        ) : (
          <form action={logoutAction}>
            <button className="btn btn-outline">Se déconnecter</button>
          </form>
        )}
      </div>
    </main>
  );
}
