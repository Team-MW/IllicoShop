import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Badge, OrConfirm } from '@/components/Badge';
import { Icon, type IconName } from '@/components/Icon';
import { Photo } from '@/components/Photo';
import { SearchBar } from '@/components/SearchBar';
import { getStore } from '@/lib/db';
import { Breadcrumbs, JsonLd } from '@/components/Seo';
import { VehicleCard } from '@/components/VehicleCard';
import { getConfig } from '@/lib/config';
import { CATEGORY_LABEL, euro, euroOr } from '@/lib/format';
import { pageMeta } from '@/lib/seo';
import type { VehicleCategory } from '@/lib/types';
import { periodQuery, readPeriod, todayParis } from '@/lib/period';
import { offerFor } from '@/lib/site';

type Props = { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

// Un brouillon (véhicule proposé, non confirmé) n'est jamais visible publiquement.
const findPublished = async (id: string) => (await getStore().read()).vehicles.find((v) => v.id === id && v.status === 'publie');

const CATEGORY_PAGE: Record<VehicleCategory, { href: string; label: string }> = {
  fourgon: { href: '/location-fourgon-toulouse', label: 'Location de fourgon' },
  caisse_hayon: { href: '/location-camion-hayon-toulouse', label: 'Camion avec hayon' },
  camion: { href: '/location-camion-toulouse', label: 'Camions poids lourds' },
  remorque: { href: '/remorques', label: 'Remorques' },
};

/** Texte d'usage par catégorie : du contenu utile au client, identique quel que soit l'exemplaire. */
const USAGE: Record<VehicleCategory, { title: string; items: string[] }> = {
  fourgon: {
    title: 'Idéal pour',
    items: ['déménager un studio ou un petit appartement', 'transporter un canapé, un lit ou de l’électroménager', 'livrer du matériel ou des marchandises', 'évacuer des encombrants vers la déchèterie'],
  },
  caisse_hayon: {
    title: 'Idéal pour',
    items: ['déménager un logement de plusieurs pièces', 'charger sans effort les objets lourds grâce au hayon élévateur', 'transporter des palettes ou du matériel volumineux', 'ranger facilement cartons et meubles dans une caisse aux parois droites'],
  },
  camion: {
    title: 'Idéal pour',
    items: ['les très gros volumes et les charges importantes', 'le déménagement d’une maison ou de locaux professionnels', 'le transport de palettes, de matériaux ou de machines', 'la logistique d’un chantier ou d’un événement'],
  },
  remorque: { title: 'Idéal pour', items: ['compléter le volume de votre véhicule', 'transporter du matériel de jardin ou de chantier'] },
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const v = await findPublished((await params).id);
  if (!v) return { title: 'Véhicule introuvable', robots: { index: false } };
  const price = v.pricePerDayCents !== null ? ` dès ${euro(v.pricePerDayCents)} par jour` : '';
  return pageMeta({
    title: `Location ${v.name} à Toulouse`,
    description: `Location ${v.name} à Toulouse${price} : ${(v.description ?? 'utilitaire à louer à la journée, réservation en ligne.').replace(/\.$/, '')}. Prix total affiché avant de réserver.`.slice(0, 158),
    path: `/vehicule/${v.id}`,
    image: v.photos[0]?.url,
  });
}

export default async function VehiclePage({ params, searchParams }: Props) {
  const v = await findPublished((await params).id);
  if (!v) notFound();
  const db = (await getStore().read());
  const period = readPeriod(await searchParams);
  const { available, quote } = offerFor(db, v, period);
  const kind = v.category === 'remorque' ? 'trailer' : 'van';
  const base = getConfig().publicUrl;
  const others = db.vehicles.filter((x) => x.status === 'publie' && x.id !== v.id).sort((a, b) => Number(b.category === v.category) - Number(a.category === v.category)).slice(0, 3);
  const specs: { icon: IconName; label: string; value: React.ReactNode }[] = [
    { icon: 'box', label: 'Volume utile', value: <OrConfirm value={v.volumeM3 === null ? null : String(v.volumeM3).replace('.', ',')} suffix=" m³" /> },
    { icon: 'weight', label: 'Charge utile', value: <OrConfirm value={v.payloadKg} suffix=" kg" /> },
    { icon: 'users', label: 'Places', value: <OrConfirm value={v.seats} /> },
    { icon: 'id', label: 'Permis requis', value: <OrConfirm value={v.license} /> },
    { icon: 'fuel', label: 'Carburant', value: <OrConfirm value={v.fuel} /> },
    { icon: 'lift', label: 'Hayon élévateur', value: <OrConfirm value={v.tailLift === null ? null : v.tailLift ? 'Oui' : 'Non'} /> },
    { icon: 'road', label: 'Kilométrage inclus', value: <OrConfirm value={v.includedKmPerDay} suffix=" km / jour" /> },
    { icon: 'euro', label: 'Km supplémentaire', value: <OrConfirm value={v.extraKmCents === null ? null : euro(v.extraKmCents)} /> },
  ];

  return (
    <div className="container-page pt-4 pb-24 sm:pt-8 lg:pb-0">
      <div className="mb-3 sm:mb-6">
        <Breadcrumbs items={[{ label: 'Utilitaires', href: `/catalogue?${periodQuery(period)}` }, { label: CATEGORY_PAGE[v.category].label, href: CATEGORY_PAGE[v.category].href }, { label: v.name }]} />
      </div>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'Product',
          name: `Location ${v.name}`,
          category: CATEGORY_LABEL[v.category],
          description: v.description ?? undefined,
          url: `${base}/vehicule/${v.id}`,
          ...(v.photos.length ? { image: v.photos.map((ph) => (ph.url.startsWith('http') ? ph.url : `${base}${ph.url}`)) } : {}),
          brand: { '@type': 'Brand', name: v.name.replace(/^Fourgon /, '').split(' ')[0] },
          // Le prix n'est publié que s'il est réellement connu : un véhicule « sur demande » n'annonce aucun tarif.
          ...(v.pricePerDayCents !== null
            ? {
                offers: {
                  '@type': 'Offer',
                  url: `${base}/vehicule/${v.id}`,
                  priceCurrency: 'EUR',
                  price: (v.pricePerDayCents / 100).toFixed(2),
                  priceSpecification: { '@type': 'UnitPriceSpecification', price: (v.pricePerDayCents / 100).toFixed(2), priceCurrency: 'EUR', unitCode: 'DAY' },
                  availability: 'https://schema.org/InStock',
                  businessFunction: 'http://purl.org/goodrelations/v1#LeaseOut',
                  seller: { '@type': 'AutoRental', name: db.settings.agency.name },
                },
              }
            : {}),
        }}
      />

      <div className="grid grid-cols-1 gap-10 lg:grid-cols-[1.5fr_1fr]">
        <div>
          <div className="relative aspect-[16/10] overflow-hidden rounded-3xl bg-ink">
            <Photo src={v.photos[0]?.url ?? null} alt={v.name} sizes="(min-width: 1024px) 700px, 100vw" priority kind={kind} />
          </div>
          {v.photos.length > 1 && (
            <div className="mt-3 grid grid-cols-3 gap-3">
              {v.photos.slice(1, 4).map((p) => (
                <div key={p.url} className="relative aspect-[16/10] overflow-hidden rounded-2xl bg-ink">
                  <Photo src={p.url} alt={`${v.name}, autre vue`} sizes="(min-width: 1024px) 230px, 33vw" kind={kind} />
                </div>
              ))}
            </div>
          )}
          {v.photos.length > 0 && (
            <p className="mt-3 text-xs leading-relaxed text-muted">
              Photos d’illustration, non contractuelles. Crédits :{' '}
              {v.photos.slice(0, 4).map((p, i) => (
                <span key={p.url}>
                  {i > 0 && ' · '}
                  {p.sourceUrl ? (
                    <a href={p.sourceUrl} rel="noopener noreferrer" target="_blank" className="underline">
                      {p.credit}
                    </a>
                  ) : (
                    p.credit
                  )}{' '}
                  ({p.license})
                </span>
              ))}
              , via Wikimedia Commons.
            </p>
          )}

          <div className="mt-10">
            <Badge>{CATEGORY_LABEL[v.category]}</Badge>
            <h1 className="mt-3 text-3xl font-extrabold sm:text-4xl">
              Location {v.name} <span className="block text-lg font-semibold text-muted sm:text-xl">à Toulouse</span>
            </h1>
            {v.note && (
              <p className="mt-3 flex items-start gap-2 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
                <Icon name="info" className="mt-0.5 size-4" />
                {v.note}
              </p>
            )}
            {v.description && <p className="mt-4 max-w-2xl leading-relaxed text-ink/80">{v.description}</p>}
          </div>

          <h2 className="mt-10 text-xl font-bold">Caractéristiques</h2>
          <dl className="mt-4 grid gap-3 sm:grid-cols-2">
            {specs.map((s) => (
              <div key={s.label} className="flex items-center gap-3 rounded-xl border border-line bg-white px-4 py-3">
                <Icon name={s.icon} className="size-5 text-muted" />
                <dt className="text-sm text-muted">{s.label}</dt>
                <dd className="ml-auto text-sm font-semibold">{s.value}</dd>
              </div>
            ))}
          </dl>

          <h2 className="mt-10 text-xl font-bold">{USAGE[v.category].title}</h2>
          <ul className="mt-4 grid gap-2.5 sm:grid-cols-2">
            {USAGE[v.category].items.map((item) => (
              <li key={item} className="flex items-start gap-2.5 text-sm leading-relaxed text-ink/80">
                <Icon name="check" className="mt-0.5 size-4 text-ink" />
                {item}
              </li>
            ))}
          </ul>

          <h2 className="mt-10 text-xl font-bold">Bon à savoir</h2>
          <div className="prose-page mt-3 max-w-none text-sm">
            <ul>
              <li>
                Le retrait et le retour se font à l’agence, {db.settings.agency.address}, {db.settings.agency.zip} {db.settings.agency.city}. Voir <Link href="/agence">les informations pratiques</Link>.
              </li>
              <li>
                Chaque tranche de 24 heures commencée compte pour un jour de location. Le prix est figé au moment de la réservation.
              </li>
              <li>
                La caution est une empreinte bancaire, non débitée : <Link href="/guide/caution-location-utilitaire">comment fonctionne la caution ?</Link>
              </li>
              <li>
                Le jour du départ, présentez votre permis original et une pièce d’identité : <Link href="/guide/preparer-sa-location">bien préparer sa location</Link>.
              </li>
              <li>
                Un doute sur le véhicule adapté ? Consultez <Link href="/guide/quel-utilitaire-choisir">quel utilitaire choisir</Link> et <Link href={CATEGORY_PAGE[v.category].href}>{CATEGORY_PAGE[v.category].label.toLowerCase()}</Link>.
              </li>
            </ul>
          </div>
        </div>

        <aside id="reserver" className="lg:sticky lg:top-24 lg:self-start">
          <div className="card p-5 sm:p-6">
            <h2 className="text-xl font-bold">Votre location</h2>
            <div className="mt-4">
              <SearchBar debut={period.debut} fin={period.fin} minDate={todayParis()} action={`/vehicule/${v.id}`} submitLabel="Recalculer le prix" stacked />
            </div>

            {period.error ? (
              <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-800">
                {period.error}
              </p>
            ) : quote ? (
              <>
                <dl className="mt-6 space-y-2.5 border-t border-line pt-5 text-sm">
                  <div className="flex justify-between">
                    <dt className="text-muted">
                      {euro(quote.pricePerDayCents)} × {quote.days} jour{quote.days > 1 ? 's' : ''}
                    </dt>
                    <dd className="font-semibold">{euro(quote.rentalCents)}</dd>
                  </div>
                  <div className="flex items-baseline justify-between border-t border-line pt-3">
                    <dt className="font-bold">Total</dt>
                    <dd className="font-display text-3xl font-extrabold">{euro(quote.totalCents)}</dd>
                  </div>
                  <div className="flex justify-between text-muted">
                    <dt>Caution (non débitée, à part)</dt>
                    <dd className="font-semibold text-ink">{euroOr(quote.depositCents)}</dd>
                  </div>
                  {quote.includedKm !== null && (
                    <div className="flex justify-between text-muted">
                      <dt>Kilométrage inclus</dt>
                      <dd className="font-semibold text-ink">{quote.includedKm} km</dd>
                    </div>
                  )}
                </dl>
                <p className="mt-3 text-xs text-muted">
                  {db.settings.pricesIncludeVat === false ? 'Prix hors taxes.' : db.settings.pricesIncludeVat ? 'Prix TTC.' : 'Prix indiqués TTC, sous réserve de confirmation par l’agence.'} Options à choisir à l’étape suivante.
                </p>
                {available ? (
                  <Link href={`/reservation/${v.id}?${periodQuery(period)}`} className="btn btn-primary btn-lg mt-5 w-full">
                    Réserver ce véhicule <Icon name="arrow" className="size-4" />
                  </Link>
                ) : (
                  <p role="status" className="mt-5 rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-800">
                    Ce véhicule n’est pas disponible sur ces dates. Essayez d’autres dates.
                  </p>
                )}
              </>
            ) : (
              <div className="mt-6 border-t border-line pt-5">
                <p className="font-display text-2xl font-extrabold">Tarif sur demande</p>
                <p className="mt-2 text-sm leading-relaxed text-muted">Ce véhicule n’est pas encore réservable en ligne. Contactez l’agence pour connaître son tarif et sa disponibilité sur vos dates.</p>
                <Link href="/agence" className="btn btn-primary btn-lg mt-5 w-full">
                  Contacter l’agence <Icon name="arrow" className="size-4" />
                </Link>
              </div>
            )}
          </div>
          <ul className="mt-4 space-y-2 px-2 text-xs text-muted">
            <li className="flex items-center gap-2">
              <Icon name="lock" className="size-4" /> Paiement sur une page sécurisée, carte jamais conservée
            </li>
            <li className="flex items-center gap-2">
              <Icon name="check" className="size-4" /> Aucun paiement à cette étape
            </li>
          </ul>
        </aside>
      </div>
      {others.length > 0 && (
        <section className="mt-14" aria-labelledby="autres-vehicules">
          <h2 id="autres-vehicules" className="text-2xl font-extrabold">
            Autres véhicules à louer
          </h2>
          <div className="mt-5 grid gap-5 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3">
            {others.map((o) => (
              <VehicleCard key={o.id} vehicle={o} {...offerFor(db, o, period)} href={`/vehicule/${o.id}?${periodQuery(period)}`} />
            ))}
          </div>
        </section>
      )}

      {/* Téléphone : le prix et l'action principale restent toujours sous le pouce. */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white/95 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] shadow-[0_-8px_24px_-12px_rgb(12_18_34/0.25)] backdrop-blur lg:hidden">
        <div className="flex items-center justify-between gap-3">
          {quote && !period.error ? (
            <>
              <div className="min-w-0">
                <p className="font-display text-xl leading-none font-extrabold">{euro(quote.totalCents)}</p>
                <p className="mt-1 truncate text-xs text-muted">
                  {quote.days} jour{quote.days > 1 ? 's' : ''} · caution à part
                </p>
              </div>
              {available ? (
                <Link href={`/reservation/${v.id}?${periodQuery(period)}`} className="btn btn-primary">
                  Réserver <Icon name="arrow" className="size-4" />
                </Link>
              ) : (
                <a href="#reserver" className="btn btn-outline">
                  Changer les dates
                </a>
              )}
            </>
          ) : period.error && v.pricePerDayCents !== null ? (
            <>
              <p className="min-w-0 text-sm font-semibold text-red-800">Dates à corriger</p>
              <a href="#reserver" className="btn btn-dark">
                Choisir mes dates
              </a>
            </>
          ) : (
            <>
              <p className="min-w-0 font-display text-lg leading-tight font-extrabold">Tarif sur demande</p>
              <Link href="/agence" className="btn btn-primary">
                Contacter l’agence
              </Link>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
