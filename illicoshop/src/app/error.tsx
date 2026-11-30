'use client';

import Link from 'next/link';
import { useEffect } from 'react';

/** Page affichée si une erreur inattendue survient : en français, avec de quoi repartir. */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-5 px-6 text-center">
      <p className="eyebrow">Une erreur est survenue</p>
      <h1 className="text-3xl font-extrabold sm:text-4xl">Cette page n’a pas pu s’afficher</h1>
      <p className="max-w-md text-muted">Le problème vient de notre côté et il est sans doute passager. Réessayez dans un instant ; si cela continue, contactez l’agence.</p>
      <div className="flex flex-wrap justify-center gap-3">
        <button type="button" onClick={reset} className="btn btn-dark">
          Réessayer
        </button>
        <Link href="/" className="btn btn-outline">
          Retour à l’accueil
        </Link>
      </div>
      {error.digest && <p className="text-xs text-muted">Référence : {error.digest}</p>}
    </main>
  );
}
