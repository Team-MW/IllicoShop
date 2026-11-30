import Link from 'next/link';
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
  { icon: 'truck', title: 'Prenez la route', text: 'Présentez votre permis et une pièce d’identité à l’agence de Colomiers, récupérez les clés, c’est parti.' },
];

const PROMISES: { icon: IconName; title: string; text: string }[] = [
  { icon: 'euro', title: 'Le prix total, tout de suite', text: 'Le montant affiché correspond à vos dates et à vos options. La caution est toujours indiquée à part.' },
  { icon: 'lock', title: 'Votre carte reste chez la banque', text: 'Le paiement se fait sur une page sécurisée de notre prestataire. Nous ne voyons ni ne conservons votre numéro de carte.' },
  { icon: 'shield', title: 'Une caution non débitée', text: 'La caution est une simple empreinte bancaire : la somme est bloquée puis libérée au retour, sans prélèvement.' },
  { icon: 'clock', title: 'Un suivi clair', text: 'Statut de la réservation, paiements, caution : tout est visible à tout moment depuis votre lien de suivi.' },
];

export const metadata = pageMeta({
  title: 'Location d’utilitaires à Colomiers, près de Toulouse | IllicoShop',
  description: 'Louez un fourgon, un camion avec hayon ou un camion porteur à Colomiers, aux portes de Toulouse. Disponibilités et prix total en ligne, réservation en quelques minutes.',
  path: '/',
  image: '/vehicles/renault-master-1.jpg',
});

export default async function HomePage() {
  const db = (await getStore().read());
  const now = Date.now();
  const def = defaultPeriod(now);
  const period = readPeriod({}, now);
  const vehicles = db.vehicles.filter((v) => v.status === 'publie');
  const a = db.settings.agency;
  const base = getConfig().publicUrl;
  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'AutoRental',
      '@id': `${base}/#agence`,
      name: a.name,
      url: base,
      description: 'Location de véhicules utilitaires à Colomiers, près de Toulouse : fourgons, camions avec hayon, camions porteurs.',
      image: `${base}/vehicles/renault-master-1.jpg`,
      address: { '@type': 'PostalAddress', streetAddress: a.address, postalCode: a.zip, addressLocality: a.city, addressRegion: 'Occitanie', addressCountry: 'FR' },
      areaServed: ['Colomiers', 'Toulouse', 'Blagnac', 'Tournefeuille', 'Cornebarrieu', 'Pibrac', 'Plaisance-du-Touch'].map((name) => ({ '@type': 'City', name })),
      ...(a.phone ? { telephone: a.phone } : {}),
      ...(a.email ? { email: a.email } : {}),
      ...(a.hours ? { openingHours: a.hours } : {}),
      makesOffer: vehicles.map((v) => ({ '@type': 'Offer', itemOffered: { '@type': 'Product', name: `Location ${v.name}`, url: `${base}/vehicule/${v.id}` } })),
    },
    { '@context': 'https://schema.org', '@type': 'WebSite', '@id': `${base}/#site`, name: a.name, url: base, inLanguage: 'fr-FR', publisher: { '@id': `${base}/#agence` } },
  ];

  return (
    <>
      <JsonLd data={jsonLd} />

      <section className="on-dark relative overflow-hidden bg-ink text-white">
        <div className="pointer-events-none absolute -top-40 -right-40 size-[36rem] rounded-full bg-lime/10 blur-3xl" aria-hidden="true" />
        <div className="container-page relative pt-10 pb-28 sm:pt-20 sm:pb-36">
          <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/15 px-3.5 py-1.5 text-xs font-semibold text-white/80">
            <Icon name="pin" className="size-3.5 text-lime" />
            {a.city} · secteur Toulouse
          </p>
          <h1 className="max-w-3xl text-[2.35rem] leading-[1.05] font-extrabold sm:text-6xl">
            Location d’utilitaires à Colomiers, <span className="text-lime">illico.</span>
          </h1>
          <p className="mt-4 max-w-xl text-base leading-relaxed text-white/70 sm:mt-5 sm:text-lg">
            Fourgons, camions avec hayon et camions porteurs à louer aux portes de Toulouse. Choisissez vos dates, voyez le prix total, réservez en quelques minutes.
          </p>
        </div>
      </section>

      <section className="container-page relative z-10 -mt-20" aria-label="Rechercher un véhicule">
        <div className="card p-4 sm:p-5">
          <SearchBar tabs debut={def.debut} fin={def.fin} minDate={todayParis(now)} agencyLabel={agencyLabel(db)} />
          {!a.hours && <p className="mt-3 text-xs text-muted">Horaires de retrait et de retour à confirmer avec l’agence.</p>}
        </div>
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
        {vehicles.length ? (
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

      <section className="on-dark mt-16 bg-ink py-14 text-white sm:mt-24 sm:py-20">
        <div className="container-page">
          <p className="text-xs font-bold tracking-[0.18em] text-lime uppercase">Nos engagements</p>
          <h2 className="mt-2 max-w-2xl text-3xl font-extrabold sm:text-4xl">Une location sans mauvaise surprise</h2>
          <div className="mt-10 grid gap-x-10 gap-y-8 sm:mt-12 sm:grid-cols-2 sm:gap-y-10 lg:grid-cols-4">
            {PROMISES.map((p) => (
              <div key={p.title}>
                <Icon name={p.icon} className="size-7 text-lime" />
                <h3 className="mt-4 font-sans text-base font-bold">{p.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-white/60">{p.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="container-page mt-16 sm:mt-24" aria-labelledby="locations-titre">
        <p className="eyebrow">Nos locations</p>
        <h2 id="locations-titre" className="mt-2 max-w-3xl text-3xl font-extrabold sm:text-4xl">
          Un utilitaire pour chaque besoin, à Colomiers
        </h2>
        <div className="mt-5 grid gap-8 lg:grid-cols-[1.3fr_1fr]">
          <div className="prose-page max-w-none">
            <p>
              IllicoShop loue des véhicules utilitaires à Colomiers, dans l’ouest de l’agglomération toulousaine. Que vous prépariez un <Link href="/location-utilitaire-demenagement">déménagement</Link>, que vous deviez transporter un
              meuble ou livrer du matériel, vous trouvez ici le véhicule adapté : un <Link href="/location-fourgon">fourgon</Link> qui se conduit avec le permis B, un{' '}
              <Link href="/location-camion-hayon">camion caisse avec hayon élévateur</Link> pour les charges lourdes, ou un <Link href="/location-camion">camion porteur</Link> pour les très gros volumes.
            </p>
            <p>
              La réservation se fait en ligne : vous choisissez vos dates, vous voyez immédiatement les véhicules disponibles et leur <strong>prix total</strong>, puis vous recevez un numéro de réservation et un lien de suivi personnel.
              L’agence se trouve {a.address}, à {a.city}, tout près de Toulouse, Blagnac et Tournefeuille : voir <Link href="/location-utilitaire-toulouse">la location d’utilitaire près de Toulouse</Link>.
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
          <p className="text-sm leading-relaxed text-muted">Livraison, transport de matériel, déménagement : décrivez votre trajet et l’agence revient vers vous avec une proposition sur mesure.</p>
          <Link href="/avec-chauffeur" className="btn btn-dark mt-auto">
            Demander un devis <Icon name="arrow" className="size-4" />
          </Link>
        </div>
        <div className="card flex flex-col items-start gap-4 p-6 sm:p-8">
          <span className="flex size-11 items-center justify-center rounded-xl bg-ink text-lime">
            <Icon name="pin" />
          </span>
          <h2 className="text-2xl font-extrabold">Une agence à Colomiers</h2>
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
