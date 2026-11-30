import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Badge, OrConfirm } from '@/components/Badge';
import { Icon, type IconName } from '@/components/Icon';
import { Photo } from '@/components/Photo';
import { SearchBar } from '@/components/SearchBar';
import { getStore } from '@/lib/db';
import { CATEGORY_LABEL, euro, euroOr } from '@/lib/format';
import { periodQuery, readPeriod, todayParis } from '@/lib/period';
import { offerFor } from '@/lib/site';

type Props = { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

// Un brouillon (véhicule proposé, non confirmé) n'est jamais visible publiquement.
const findPublished = async (id: string) => (await getStore().read()).vehicles.find((v) => v.id === id && v.status === 'publie');

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const v = await findPublished((await params).id);
  if (!v) return { title: 'Véhicule introuvable' };
  return { title: `${v.name} — location à Colomiers`, description: v.description ?? undefined, alternates: { canonical: `/vehicule/${v.id}` } };
}

export default async function VehiclePage({ params, searchParams }: Props) {
  const v = await findPublished((await params).id);
  if (!v) notFound();
  const db = (await getStore().read());
  const period = readPeriod(await searchParams);
  const { available, quote } = offerFor(db, v, period);
  const kind = v.category === 'remorque' ? 'trailer' : 'van';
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
    <div className="container-page pt-8">
      <nav className="mb-6 text-sm text-muted" aria-label="Fil d’Ariane">
        <Link href={`/catalogue?${periodQuery(period)}`} className="hover:text-ink hover:underline">
          Utilitaires
        </Link>{' '}
        / <span className="text-ink">{v.name}</span>
      </nav>

      <div className="grid gap-10 lg:grid-cols-[1.5fr_1fr]">
        <div>
          <div className="relative aspect-[16/10] overflow-hidden rounded-3xl bg-ink">
            <Photo src={v.photos[0]?.url ?? null} alt={v.name} sizes="(min-width: 1024px) 700px, 100vw" priority kind={kind} />
          </div>
          {v.photos.length > 1 && (
            <div className="mt-3 grid grid-cols-3 gap-3">
              {v.photos.slice(1, 4).map((p) => (
                <div key={p.url} className="relative aspect-[16/10] overflow-hidden rounded-2xl bg-ink">
                  <Photo src={p.url} alt={`${v.name}, autre vue`} sizes="240px" kind={kind} />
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
            <h1 className="mt-3 text-3xl font-extrabold sm:text-4xl">{v.name}</h1>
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
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="card p-6">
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
    </div>
  );
}
