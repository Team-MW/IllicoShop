import Link from 'next/link';
import { redirect } from 'next/navigation';
import { logoutAction } from '../actions';
import { getUser } from '@/lib/auth';
import { ROLE_LABEL } from '@/lib/format';

export default async function DeniedPage() {
  const user = await getUser();
  if (!user) redirect('/admin/connexion');
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 px-6 text-center">
      <h1 className="text-3xl font-extrabold">Accès non autorisé</h1>
      <p className="max-w-md text-muted">
        Votre rôle ({ROLE_LABEL[user.role]}) ne donne pas accès à cette page.
        {user.role === 'chauffeur' && ' L’espace dédié aux chauffeurs (missions) n’est pas encore disponible.'}
      </p>
      <div className="flex gap-3">
        {user.role !== 'chauffeur' && (
          <Link href="/admin" className="btn btn-dark">
            Tableau de bord
          </Link>
        )}
        <form action={logoutAction}>
          <button className="btn btn-outline">Se déconnecter</button>
        </form>
      </div>
    </main>
  );
}
