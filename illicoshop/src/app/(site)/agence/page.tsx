import type { Metadata } from 'next';
import { pageMeta } from '@/lib/seo';
import Link from 'next/link';
import { OrConfirm } from '@/components/Badge';
import { Icon, type IconName } from '@/components/Icon';
import { Prose, RelatedLinks } from '@/components/ContentPage';
import { Breadcrumbs, JsonLd } from '@/components/Seo';
import { getConfig } from '@/lib/config';
import { getStore } from '@/lib/db';

export const metadata: Metadata = pageMeta({
  title: 'Agence de location d’utilitaires à Toulouse',
  description: 'Agence IllicoShop, location d’utilitaires à Toulouse ouest : adresse, accès, contact et documents à prévoir le jour du départ. Retrait et retour sur place.',
  path: '/agence',
});

export default async function AgencyPage() {
  const a = (await getStore().read()).settings.agency;
  const fullAddress = `${a.address}, ${a.zip} ${a.city}`;
  const mapUrl = `https://www.openstreetmap.org/search?query=${encodeURIComponent(fullAddress)}`;
  const rows: { icon: IconName; label: string; value: React.ReactNode }[] = [
    { icon: 'pin', label: 'Adresse', value: fullAddress },
    { icon: 'phone', label: 'Téléphone', value: a.phone ? <a href={`tel:${a.phone.replace(/\s/g, '')}`} className="underline">{a.phone}</a> : <OrConfirm value={null} /> },
    { icon: 'mail', label: 'E-mail', value: a.email ? <a href={`mailto:${a.email}`} className="underline">{a.email}</a> : <OrConfirm value={null} /> },
    { icon: 'clock', label: 'Horaires', value: <OrConfirm value={a.hours} /> },
  ];
  return (
    <div className="container-page max-w-4xl pt-8 sm:pt-12">
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'AutoRental',
          '@id': `${getConfig().publicUrl}/#agence`,
          name: a.name,
          url: `${getConfig().publicUrl}/agence`,
          address: { '@type': 'PostalAddress', streetAddress: a.address, postalCode: a.zip, addressLocality: a.city, addressRegion: 'Occitanie', addressCountry: 'FR' },
          ...(a.phone ? { telephone: a.phone } : {}),
          ...(a.email ? { email: a.email } : {}),
          ...(a.hours ? { openingHours: a.hours } : {}),
        }}
      />
      <Breadcrumbs items={[{ label: 'L’agence' }]} />
      <p className="eyebrow mt-5">L’agence</p>
      <h1 className="mt-2 text-3xl font-extrabold sm:text-4xl">Agence de location d’utilitaires à Toulouse</h1>
      <p className="mt-3 max-w-2xl text-muted">L’agence {a.name} loue des fourgons, un camion avec hayon et des camions porteurs. Le retrait et le retour des véhicules se font sur place, dans l’ouest de l’agglomération toulousaine.</p>
      <div className="mt-8 grid gap-6 md:grid-cols-2">
        <dl className="card divide-y divide-line">
          {rows.map((r) => (
            <div key={r.label} className="flex items-start gap-4 p-5">
              <span className="flex size-10 items-center justify-center rounded-xl bg-paper">
                <Icon name={r.icon} />
              </span>
              <div>
                <dt className="text-xs font-semibold tracking-wide text-muted uppercase">{r.label}</dt>
                <dd className="mt-0.5 font-semibold whitespace-pre-line">{r.value}</dd>
              </div>
            </div>
          ))}
        </dl>
        <div className="on-dark flex flex-col justify-between gap-8 rounded-2xl bg-ink p-6 text-white sm:p-8">
          <div>
            <Icon name="pin" className="size-8 text-lime" />
            <p className="mt-4 font-display text-2xl leading-snug font-extrabold">
              {a.address}
              <br />
              {a.zip} {a.city}
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <a href={mapUrl} target="_blank" rel="noopener noreferrer" className="btn btn-primary">
              Voir sur la carte <Icon name="external" className="size-4" />
            </a>
            <Link href="/catalogue" className="btn border border-white/25 text-white hover:border-lime hover:text-lime">
              Voir les véhicules
            </Link>
          </div>
        </div>
      </div>
      <section className="mt-12">
        <h2 className="text-2xl font-extrabold">À prévoir le jour du départ</h2>
        <ul className="mt-5 grid gap-4 sm:grid-cols-3">
          {[
            ['id', 'Votre permis de conduire', 'L’original, en cours de validité.'],
            ['users', 'Une pièce d’identité', 'Carte d’identité ou passeport.'],
            ['card', 'La carte du conducteur', 'Pour l’empreinte de caution, non débitée.'],
          ].map(([icon, title, text]) => (
            <li key={title} className="card p-5">
              <Icon name={icon as IconName} className="size-6" />
              <p className="mt-3 font-bold">{title}</p>
              <p className="mt-1 text-sm text-muted">{text}</p>
            </li>
          ))}
        </ul>
      </section>
      <div className="mt-12 [&>div]:px-0">
        <Prose>
          <h2>Venir à l’agence</h2>
          <p>
            L’agence se trouve {a.address}, {a.zip} {a.city}, dans l’ouest de l’agglomération toulousaine : elle est facilement accessible depuis Toulouse, Blagnac, Tournefeuille, Cornebarrieu, Pibrac ou Plaisance-du-Touch. Le bouton « Voir sur
            la carte » ci-dessus ouvre l’itinéraire.
          </p>
          <h2>Ce que vous pouvez louer</h2>
          <ul>
            <li>
              des <Link href="/location-fourgon-toulouse">fourgons</Link> qui se conduisent avec le permis B ;
            </li>
            <li>
              un <Link href="/location-camion-hayon-toulouse">camion caisse avec hayon élévateur</Link> ;
            </li>
            <li>
              des <Link href="/location-camion-toulouse">camions porteurs</Link>, avec un permis poids lourd ;
            </li>
            <li>
              un <Link href="/avec-chauffeur">utilitaire avec chauffeur</Link>, sur demande.
            </li>
          </ul>
          <h2>Réserver et suivre sa location</h2>
          <p>
            La réservation se fait en ligne depuis la page <Link href="/catalogue">Utilitaires</Link>. Vous recevez un numéro de réservation et un lien de suivi personnel, qui permet de payer en ligne, de déposer la caution et de suivre
            l’avancement de votre dossier. Si vous avez égaré ce lien, l’agence peut vous le retransmettre. Les réponses aux questions courantes sont réunies dans la <Link href="/faq">foire aux questions</Link>.
          </p>
        </Prose>
      </div>
      <RelatedLinks current="/agence" />
    </div>
  );
}
