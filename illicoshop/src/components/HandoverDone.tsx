import Link from 'next/link';
import { ClearDraft } from './ClearDraft';

/** Écran de fin du parcours départ / retour. */
export function HandoverDone({ mode, id, line, failedPhotos, due }: { mode: 'depart' | 'retour'; id: string; line: string; failedPhotos: number; /** Retour : total noté au décompte, à encaisser. */ due?: string | null }) {
  const dep = mode === 'depart';
  return (
    <div className="mx-auto max-w-lg text-center">
      <ClearDraft id={id} mode={mode} />
      <div className="card p-6 sm:p-8">
        <p className="mx-auto flex size-16 items-center justify-center rounded-full bg-lime text-3xl font-bold text-ink" aria-hidden="true">
          ✓
        </p>
        <h1 className="mt-4 text-2xl font-extrabold">{dep ? 'Départ enregistré' : 'Retour enregistré'}</h1>
        <p className="mt-2 text-sm text-muted">{line}</p>
        <p className="mt-3 text-sm">{dep ? 'Vous pouvez remettre les clés au client.' : 'Le véhicule est de nouveau disponible après sa préparation.'}</p>
        {due && <p className="mt-3 rounded-xl bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-950">Reste à encaisser sur la fiche, frais de retour compris : {due} €.</p>}
        {failedPhotos > 0 && (
          <p className="mt-3 rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-900">
            {failedPhotos} photo{failedPhotos > 1 ? 's n’ont' : ' n’a'} pas pu être enregistrée{failedPhotos > 1 ? 's' : ''} : ajoutez-{failedPhotos > 1 ? 'les' : 'la'} depuis la fiche, dans les pièces du dossier.
          </p>
        )}
        <div className="mt-6 grid gap-2">
          <Link href={`/admin/reservations/${id}`} className="btn btn-primary btn-lg">
            {dep ? 'Voir la réservation' : 'Encaisser et clôturer sur la fiche'}
          </Link>
          <Link href={`/admin/reservations/${id}/contrat`} className="btn btn-outline">
            Ouvrir le contrat et l’état des lieux
          </Link>
          <Link href="/admin/planning" className="btn btn-outline">
            Retour au planning
          </Link>
        </div>
      </div>
    </div>
  );
}
