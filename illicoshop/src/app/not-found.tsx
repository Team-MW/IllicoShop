import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-5 px-6 text-center">
      <p className="eyebrow">Erreur 404</p>
      <h1 className="text-4xl font-extrabold">Cette page n’existe pas</h1>
      <p className="max-w-md text-muted">Le lien est peut-être incomplet, ou la page a été déplacée.</p>
      <Link href="/" className="btn btn-dark">
        Retour à l’accueil
      </Link>
    </main>
  );
}
