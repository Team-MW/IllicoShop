'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { startTransition, useEffect } from 'react';

/** Erreur dans l'espace agence : le menu reste affiché, et « Réessayer » relit vraiment la page sur le serveur. */
export default function AdminError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const router = useRouter();
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <div className="card mx-auto mt-6 max-w-lg p-6 text-center sm:p-8">
      <p className="eyebrow">Une erreur est survenue</p>
      <h1 className="mt-2 text-2xl font-extrabold">Cette page n’a pas pu s’afficher</h1>
      <p className="mt-3 text-sm text-muted">C’est sans doute passager (connexion ou service de connexion momentanément indisponible). Votre saisie déjà enregistrée n’est pas perdue.</p>
      <div className="mt-5 grid gap-2 sm:flex sm:justify-center">
        <button
          type="button"
          onClick={() =>
            startTransition(() => {
              router.refresh();
              reset();
            })
          }
          className="btn btn-primary btn-lg"
        >
          Réessayer
        </button>
        <Link href="/admin" className="btn btn-outline btn-lg">
          Tableau de bord
        </Link>
      </div>
      {error.digest && <p className="mt-4 text-xs text-muted">Référence : {error.digest}</p>}
    </div>
  );
}
