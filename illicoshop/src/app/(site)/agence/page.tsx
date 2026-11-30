import type { Metadata } from 'next';
import { pageMeta } from '@/lib/seo';
import Link from 'next/link';
import { OrConfirm } from '@/components/Badge';
import { Icon, type IconName } from '@/components/Icon';
import { getStore } from '@/lib/db';

export const metadata: Metadata = pageMeta({
  title: 'Agence de location d’utilitaires à Colomiers',
  description: 'Adresse, contact et informations pratiques de l’agence IllicoShop, 3 rue Émile Baudot à Colomiers (31770), dans l’ouest de Toulouse.',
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
      <p className="eyebrow">L’agence</p>
      <h1 className="mt-2 text-3xl font-extrabold sm:text-4xl">{a.name}, à Colomiers</h1>
      <p className="mt-3 max-w-2xl text-muted">Le retrait et le retour des véhicules se font à l’agence, dans le secteur de Toulouse.</p>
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
    </div>
  );
}
