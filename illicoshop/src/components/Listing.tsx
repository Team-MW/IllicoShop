import Link from 'next/link';
import { Suspense } from 'react';
import { SearchBox } from './SearchBox';
import { SearchBar } from './SearchBar';
import { Breadcrumbs } from './Seo';
import { VehicleCard } from './VehicleCard';
import { getStore } from '@/lib/db';
import { CATEGORY_LABEL } from '@/lib/format';
import { periodQuery, readPeriod, todayParis } from '@/lib/period';
import { vehicleMatches } from '@/lib/search';
import { offerFor } from '@/lib/site';
import { fmtDateTime } from '@/lib/time';
import type { VehicleCategory } from '@/lib/types';

/** Page de résultats commune aux utilitaires et aux remorques. Seuls les véhicules publiés apparaissent. */
export async function Listing({
  sp,
  path,
  title,
  categories,
  emptyText,
  intro,
}: {
  sp: Record<string, string | string[] | undefined>;
  path: string;
  title: string;
  categories: VehicleCategory[];
  emptyText: string;
  intro?: React.ReactNode;
}) {
  const db = (await getStore().read());
  const period = readPeriod(sp);
  const cat = categories.find((c) => c === sp.cat) ?? null;
  const q = periodQuery(period);
  // Recherche libre : modèle, catégorie ou caractéristique (« boxer », « hayon », « 12 m3 », « permis C »…).
  const search = (Array.isArray(sp.q) ? sp.q[0] : sp.q)?.trim().slice(0, 80) ?? '';
  const sq = search ? `&q=${encodeURIComponent(search)}` : '';
  const vehicles = db.vehicles
    .filter((v) => v.status === 'publie' && categories.includes(v.category) && (!cat || v.category === cat) && vehicleMatches(v, search))
    .map((v) => ({ v, ...offerFor(db, v, period) }))
    // D'abord les véhicules réservables en ligne et disponibles, puis ceux « sur demande ».
    .sort((a, b) => Number(b.v.pricePerDayCents !== null) - Number(a.v.pricePerDayCents !== null) || Number(b.available ?? true) - Number(a.available ?? true));
  const filters: [string, string][] = [['', 'Tous'], ...categories.map((c) => [c, CATEGORY_LABEL[c]] as [string, string])];

  return (
    <>
      <section className="on-dark bg-ink pt-4 pb-20 text-white sm:pt-6 sm:pb-24">
        <div className="container-page">
          <Breadcrumbs items={[{ label: title }]} dark />
          <h1 className="mt-4 text-3xl font-extrabold sm:text-4xl">{title}</h1>
          {!period.error && (
            <p className="mt-2 text-sm text-white/60">
              Du {fmtDateTime(period.startUtc!)} au {fmtDateTime(period.endUtc!)}
              {!period.chosen && ' (dates proposées par défaut)'}
            </p>
          )}
        </div>
      </section>
      <div className="container-page -mt-14">
        <div className="card p-4">
          <SearchBar debut={period.debut} fin={period.fin} minDate={todayParis()} action={path} submitLabel="Mettre à jour" hidden={{ ...(cat ? { cat } : {}), ...(search ? { q: search } : {}) }} />
        </div>
        {period.error && (
          <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-800">
            {period.error}
          </p>
        )}
        {categories.length > 1 && (
          <nav className="-mx-4 mt-6 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:mt-8 sm:flex-wrap sm:px-0" aria-label="Filtrer par catégorie">
            {filters.map(([id, label]) => (
              <Link key={id} href={`${path}?${q}${id ? `&cat=${id}` : ''}${sq}`} aria-current={(cat ?? '') === id ? 'true' : undefined} className={`btn btn-sm ${(cat ?? '') === id ? 'btn-dark' : 'btn-outline'}`}>
                {label}
              </Link>
            ))}
          </nav>
        )}
        <div className="mt-4 flex flex-col gap-2 sm:mt-5 sm:flex-row sm:items-center sm:gap-4">
          <Suspense fallback={<div className="h-12 flex-1 rounded-xl border border-line bg-white" />}>
            <SearchBox placeholder="Modèle, volume, hayon, permis…" label="Rechercher un véhicule" className="min-w-0 flex-1 sm:max-w-md" />
          </Suspense>
          <p className="text-sm text-muted" aria-live="polite">
            {vehicles.length} véhicule{vehicles.length > 1 ? 's' : ''}
            {search ? ` pour « ${search} »` : ''}
          </p>
        </div>
        {/* Titre de section pour les lecteurs d'écran : garde une hiérarchie de titres correcte. */}
        <h2 className="sr-only">Véhicules proposés</h2>
        {vehicles.length ? (
          <div className="mt-6 grid gap-5 sm:mt-8 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3">
            {vehicles.map(({ v, available, quote }, i) => (
              <VehicleCard key={v.id} vehicle={v} available={available} quote={quote} href={`/vehicule/${v.id}?${q}`} priority={i === 0} />
            ))}
          </div>
        ) : (
          <div className="card mt-8 p-10 text-center">
            <p className="mx-auto max-w-md text-muted">{search ? `Aucun véhicule ne correspond à « ${search} ». Essayez un autre mot : un modèle (Master, Boxer…), « fourgon », « hayon », « permis C ».` : emptyText}</p>
            <Link href={search ? `${path}?${q}${cat ? `&cat=${cat}` : ''}` : '/agence'} className="btn btn-outline mt-5">
              {search ? 'Voir tous les véhicules' : 'Contacter l’agence'}
            </Link>
          </div>
        )}
        {intro && <div className="prose-page mt-12 max-w-3xl">{intro}</div>}
      </div>
    </>
  );
}
