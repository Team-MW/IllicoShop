import Image from 'next/image';
import Link from 'next/link';
import { Suspense } from 'react';
import { SearchBox } from '@/components/SearchBox';
import { vehicleMatches } from '@/lib/search';
import { JsonLd } from '@/components/Seo';
import { GUIDE_PAGES, RENTAL_PAGES } from '@/content/links';
import { getConfig } from '@/lib/config';
import { pageMeta } from '@/lib/seo';
import { Icon, type IconName } from '@/components/Icon';
import { SearchBar } from '@/components/SearchBar';
import { VehicleCard } from '@/components/VehicleCard';
import { getStore } from '@/lib/db';
import { defaultPeriod, periodQuery, readPeriod, todayParis } from '@/lib/period';
import { agencyLabel, offerFor } from '@/lib/site';

const STEPS: { icon: IconName; title: string; text: string }[] = [
  { icon: 'calendar', title: 'Choisissez vos dates', text: 'Indiquez le départ et le retour : seuls les véhicules réellement disponibles vous sont proposés, avec leur prix total.' },
  { icon: 'card', title: 'Réservez en ligne', text: 'Quelques informations suffisent. Vous recevez un lien de suivi personnel pour payer et suivre votre dossier.' },
  { icon: 'truck', title: 'Prenez la route', text: 'Présentez votre permis et une pièce d’identité à l’agence de Toulouse, récupérez les clés, c’est parti.' },
];

const PROMISES: { icon: IconName; kicker: string; title: string }[] = [
  { icon: 'euro', kicker: 'Prix clair', title: 'Le prix total affiché avant de réserver' },
  { icon: 'lock', kicker: 'Paiement sécurisé', title: 'Votre carte n’est jamais conservée' },
  { icon: 'shield', kicker: 'Caution', title: 'Une simple empreinte, non débitée' },
  { icon: 'clock', kicker: 'Suivi', title: 'Votre dossier visible à tout moment' },
];

export const metadata = pageMeta({
  title: 'Location d’utilitaires à Toulouse | IllicoShop',
  absoluteTitle: true,
  description: 'Location d’utilitaire à Toulouse : fourgons et camions à louer à la journée, prix total affiché avant de réserver. Réservez en ligne en quelques minutes.',
  path: '/',
  image: '/vehicles/renault-master-1.jpg',
});

export default async function HomePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  // Recherche libre dans les véhicules (modèle, volume, hayon, permis…), directement depuis l'accueil.
  const search = (Array.isArray(sp.q) ? sp.q[0] : sp.q)?.trim().slice(0, 80) ?? '';
  const db = (await getStore().read());
  const now = Date.now();
  const def = defaultPeriod(now);
  const period = readPeriod({}, now);
  const published = db.vehicles.filter((v) => v.status === 'publie');
  const vehicles = published.filter((v) => vehicleMatches(v, search));
  const a = db.settings.agency;
  const base = getConfig().publicUrl;
  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'AutoRental',
      '@id': `${base}/#agence`,
      name: a.name,
      url: base,
      description: 'Location de véhicules utilitaires à Toulouse : fourgons, camion avec hayon et camions porteurs, à la journée.',
      slogan: 'Location d’utilitaires à Toulouse, illico',
      knowsAbout: ['Location de fourgon', 'Location de camion', 'Location d’utilitaire pour déménagement'],
      image: `${base}/vehicles/renault-master-1.jpg`,
      address: { '@type': 'PostalAddress', streetAddress: a.address, postalCode: a.zip, addressLocality: a.city, addressRegion: 'Occitanie', addressCountry: 'FR' },
      areaServed: ['Toulouse', 'Blagnac', 'Tournefeuille', 'Cornebarrieu', 'Pibrac', 'Plaisance-du-Touch'].map((name) => ({ '@type': 'City', name })),
      ...(a.phone ? { telephone: a.phone } : {}),
      ...(a.email ? { email: a.email } : {}),
      ...(a.hours ? { openingHours: a.hours } : {}),
      makesOffer: published.map((v) => ({ '@type': 'Offer', itemOffered: { '@type': 'Product', name: `Location ${v.name}`, url: `${base}/vehicule/${v.id}` } })),
    },
    { '@context': 'https://schema.org', '@type': 'WebSite', '@id': `${base}/#site`, name: a.name, url: base, inLanguage: 'fr-FR', publisher: { '@id': `${base}/#agence` } },
  ];

  return (
    <>
      <JsonLd data={jsonLd} />

      <section className="on-dark relative overflow-hidden bg-ink text-white">
        {/* Visuel du véhicule à droite, fondu dans le fond sombre (ordinateur uniquement). */}
        <div className="absolute inset-y-0 right-0 hidden w-[58%] lg:block" aria-hidden="true">
          <Image src="/vehicles/renault-master-1.jpg" alt="" fill sizes="58vw" preload className="object-cover object-[60%_55%]" />
          <div className="absolute inset-0 bg-gradient-to-r from-ink via-ink/75 to-ink/10" />
          <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-ink to-transparent" />
        </div>
        <div className="container-page relative pt-9 pb-40 sm:pt-16 sm:pb-44 lg:pt-20">
          <h1 className="max-w-3xl text-[2.5rem] leading-[0.98] font-extrabold tracking-tight uppercase sm:text-6xl lg:text-7xl">
            Louez votre <span className="text-lime">utilitaire</span> à Toulouse, <span className="text-lime">illico</span>
          </h1>
          <p className="mt-5 max-w-xl text-base leading-relaxed text-white/75 sm:text-lg">
            Fourgons, camion avec hayon et camions porteurs. Choisissez vos dates, voyez le prix total, réservez en quelques minutes.
          </p>
        </div>
      </section>

      <section className="container-page relative z-10 -mt-32 sm:-mt-36" aria-label="Rechercher un véhicule">
        <SearchBar tabs trailers={db.vehicles.some((v) => v.status === 'publie' && v.category === 'remorque')} debut={def.debut} fin={def.fin} minDate={todayParis(now)} agencyLabel={agencyLabel(db)} />
        {!a.hours && <p className="mt-4 text-xs text-muted">Horaires de retrait et de retour à confirmer avec l’agence.</p>}
      </section>

      <section className="container-page mt-12 sm:mt-16" aria-labelledby="atouts-titre">
        <h2 id="atouts-titre" className="max-w-3xl text-3xl leading-tight font-extrabold sm:text-4xl">
          La location d’utilitaires, simple et sans mauvaise surprise.
        </h2>
        <ul className="mt-8 grid gap-x-10 gap-y-7 sm:grid-cols-2 lg:grid-cols-4">
          {PROMISES.map((p) => (
            <li key={p.title} className="flex items-start gap-4">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-ink text-lime">
                <Icon name={p.icon} className="size-5" />
              </span>
              <div>
                <p className="text-sm font-semibold text-muted">{p.kicker}</p>
                <p className="mt-0.5 leading-snug font-bold">{p.title}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="container-page mt-14 sm:mt-20">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow">Nos véhicules</p>
            <h2 className="mt-2 text-3xl font-extrabold sm:text-4xl">Prêts à partir</h2>
          </div>
          <Link href="/catalogue" className="btn btn-outline">
            Tout voir <Icon name="arrow" className="size-4" />
          </Link>
        </div>
        {published.length > 0 && (
          <div id="recherche-vehicules" className="mb-6 flex scroll-mt-24 flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
            <Suspense fallback={<div className="h-12 flex-1 rounded-xl border border-line bg-white" />}>
              <SearchBox placeholder="Modèle, volume, hayon, permis…" label="Rechercher un véhicule" anchor="recherche-vehicules" className="min-w-0 flex-1 sm:max-w-md" />
            </Suspense>
            <p className="text-sm text-muted" aria-live="polite">
              {vehicles.length} véhicule{vehicles.length > 1 ? 's' : ''}
              {search ? ` pour « ${search} »` : ''}
            </p>
          </div>
        )}
        {published.length > 0 && vehicles.length === 0 ? (
          <p className="card p-8 text-center text-muted">Aucun véhicule ne correspond à « {search} ». Essayez un modèle (Master, Boxer…), « fourgon », « hayon » ou « permis C ».</p>
        ) : vehicles.length ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {vehicles.map((v) => (
              <VehicleCard key={v.id} vehicle={v} {...offerFor(db, v, period)} href={`/vehicule/${v.id}?${periodQuery(def)}`} />
            ))}
          </div>
        ) : (
          <p className="card p-8 text-center text-muted">Le catalogue est en cours de préparation.</p>
        )}
      </section>

      <section className="container-page mt-16 sm:mt-24">
        <p className="eyebrow">Comment ça marche</p>
        <h2 className="mt-2 text-3xl font-extrabold sm:text-4xl">Trois étapes, pas une de plus</h2>
        <ol className="mt-10 grid gap-6 md:grid-cols-3">
          {STEPS.map((s, i) => (
            <li key={s.title} className="card relative p-6">
              <span className="absolute top-5 right-6 font-display text-5xl font-extrabold text-ink/5">{i + 1}</span>
              <span className="flex size-11 items-center justify-center rounded-xl bg-lime">
                <Icon name={s.icon} />
              </span>
              <h3 className="mt-5 text-lg font-bold">{s.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">{s.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="container-page mt-16 sm:mt-24" aria-labelledby="locations-titre">
        <p className="eyebrow">Nos locations</p>
        <h2 id="locations-titre" className="mt-2 max-w-3xl text-3xl font-extrabold sm:text-4xl">
          Un utilitaire pour chaque besoin, à Toulouse
        </h2>
        <div className="mt-5 grid gap-8 lg:grid-cols-[1.3fr_1fr]">
          <div className="prose-page max-w-none">
            <p>
              IllicoShop loue des véhicules utilitaires à Toulouse. Que vous prépariez un <Link href="/location-utilitaire-demenagement-toulouse">déménagement</Link>, que vous deviez transporter un
              meuble ou livrer du matériel, vous trouvez ici le véhicule adapté : un <Link href="/location-fourgon-toulouse">fourgon</Link> qui se conduit avec le permis B, un{' '}
              <Link href="/location-camion-hayon-toulouse">camion caisse avec hayon élévateur</Link> pour les charges lourdes, ou un <Link href="/location-camion-toulouse">camion porteur</Link> pour les très gros volumes.
            </p>
            <p>
              La réservation se fait en ligne : vous choisissez vos dates, vous voyez immédiatement les véhicules disponibles et leur <strong>prix total</strong>, puis vous recevez un numéro de réservation et un lien de suivi personnel.
              L’agence se trouve {a.address}, dans l’ouest de l’agglomération, tout près de Blagnac et de Tournefeuille : voir <Link href="/location-utilitaire-toulouse">la location d’utilitaire à Toulouse</Link>.
            </p>
          </div>
          <ul className="card divide-y divide-line self-start">
            {RENTAL_PAGES.map((p) => (
              <li key={p.href}>
                <Link href={p.href} className="flex min-h-12 items-center justify-between gap-3 px-5 py-3 text-sm font-semibold hover:bg-paper">
                  {p.label} <Icon name="arrow" className="size-4 text-muted" />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="container-page mt-16 sm:mt-24" aria-labelledby="toulouse-titre">
        <div className="on-dark overflow-hidden rounded-3xl bg-ink p-6 text-white sm:p-10">
          <p className="text-xs font-bold tracking-[0.18em] text-lime uppercase">Toulouse et son agglomération</p>
          <h2 id="toulouse-titre" className="mt-2 max-w-3xl text-3xl font-extrabold sm:text-4xl">
            Votre location d’utilitaire à Toulouse
          </h2>
          <p className="mt-4 max-w-3xl leading-relaxed text-white/75">
            Notre agence est installée dans l’ouest de l’agglomération toulousaine. Elle est pratique depuis les quartiers de Saint-Martin-du-Touch, Lardenne, Purpan ou Saint-Cyprien, comme depuis les communes voisines. Vous y récupérez votre
            fourgon ou votre camion, et vous roulez où vous voulez : dans Toulouse, en Haute-Garonne ou à l’autre bout de la France.
          </p>
          <ul className="mt-6 flex flex-wrap gap-2">
            {['Toulouse', 'Blagnac', 'Tournefeuille', 'Cornebarrieu', 'Pibrac', 'Plaisance-du-Touch'].map((c) => (
              <li key={c} className="rounded-lg border border-white/15 px-3.5 py-2 text-sm font-semibold">
                {c}
              </li>
            ))}
          </ul>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link href="/location-utilitaire-toulouse" className="btn btn-primary">
              Louer un utilitaire à Toulouse <Icon name="arrow" className="size-4" />
            </Link>
            <Link href="/agence" className="btn border border-white/25 text-white hover:border-lime hover:text-lime">
              Venir à l’agence
            </Link>
          </div>
        </div>
      </section>

      <section className="container-page mt-16 sm:mt-24" aria-labelledby="guides-titre">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow">Guides pratiques</p>
            <h2 id="guides-titre" className="mt-2 text-3xl font-extrabold sm:text-4xl">
              Bien louer, ça se prépare
            </h2>
          </div>
          <Link href="/guide" className="btn btn-outline">
            Tous les guides <Icon name="arrow" className="size-4" />
          </Link>
        </div>
        <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {GUIDE_PAGES.map((g) => (
            <li key={g.href}>
              <Link href={g.href} className="card flex h-full flex-col gap-2 p-5 transition hover:-translate-y-0.5 hover:shadow-xl">
                <h3 className="font-sans text-base font-bold tracking-normal">{g.label}</h3>
                <p className="text-sm leading-relaxed text-muted">{g.summary}</p>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="container-page mt-16 grid gap-6 sm:mt-24 lg:grid-cols-2">
        <div className="card flex flex-col items-start gap-4 p-6 sm:p-8">
          <span className="flex size-11 items-center justify-center rounded-xl bg-ink text-lime">
            <Icon name="users" />
          </span>
          <h2 className="text-2xl font-extrabold">Besoin d’un chauffeur ?</h2>
          <p className="text-sm leading-relaxed text-muted">Livraison, transport de matériel, déménagement : appelez l’agence, décrivez votre trajet et recevez une proposition sur mesure.</p>
          <Link href="/avec-chauffeur" className="btn btn-dark mt-auto">
            Appeler l’agence <Icon name="arrow" className="size-4" />
          </Link>
        </div>
        <div className="card flex flex-col items-start gap-4 p-6 sm:p-8">
          <span className="flex size-11 items-center justify-center rounded-xl bg-ink text-lime">
            <Icon name="pin" />
          </span>
          <h2 className="text-2xl font-extrabold">Une agence à Toulouse</h2>
          <p className="text-sm leading-relaxed text-muted">
            Retrait et retour des véhicules au {a.address}, {a.zip} {a.city}.
          </p>
          <Link href="/agence" className="btn btn-outline mt-auto">
            Infos pratiques <Icon name="arrow" className="size-4" />
          </Link>
        </div>
      </section>
    </>
  );
}
