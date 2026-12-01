import Link from 'next/link';
import { Badge } from './Badge';
import { Icon, type IconName } from './Icon';
import { Photo } from './Photo';
import { CATEGORY_LABEL, euro } from '@/lib/format';
import type { Quote, Vehicle } from '@/lib/types';

export function specChips(v: Vehicle): { icon: IconName; label: string }[] {
  const out: { icon: IconName; label: string }[] = [];
  if (v.volumeM3 !== null) out.push({ icon: 'box', label: `${String(v.volumeM3).replace('.', ',')} m³` });
  if (v.seats !== null) out.push({ icon: 'users', label: `${v.seats} places` });
  if (v.license) out.push({ icon: 'id', label: `Permis ${v.license}` });
  if (v.tailLift) out.push({ icon: 'lift', label: 'Hayon élévateur' });
  if (v.fuel) out.push({ icon: 'fuel', label: v.fuel });
  return out;
}

export function VehicleCard({ vehicle: v, quote, available, href, priority = false }: { vehicle: Vehicle; quote: Quote | null; available: boolean | null; href: string; priority?: boolean }) {
  // Toute la carte est cliquable : le lien du titre s'étend sur la carte entière (un seul lien pour le clavier et les lecteurs d'écran).
  return (
    <article className="card group relative flex cursor-pointer flex-col overflow-hidden transition hover:-translate-y-0.5 hover:shadow-xl focus-within:ring-2 focus-within:ring-ink">
      <div className="relative block aspect-[16/10] overflow-hidden bg-ink">
        <Photo src={v.photos[0]?.url ?? null} alt={v.name} sizes="(min-width: 1024px) 380px, (min-width: 640px) 50vw, 100vw" priority={priority} kind={v.category === 'remorque' ? 'trailer' : 'van'} />
        <span className="absolute top-3 left-3 rounded-full bg-white/95 px-3 py-1 text-xs font-bold text-ink">{CATEGORY_LABEL[v.category]}</span>
      </div>
      <div className="flex flex-1 flex-col gap-4 p-5">
        <div>
          <h3 className="text-lg font-bold">
            <Link href={href} className="after:absolute after:inset-0 after:z-10 after:content-[''] group-hover:underline focus:outline-none">
              {v.name}
            </Link>
          </h3>
        </div>
        <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs font-medium text-ink/70">
          {specChips(v).map((c) => (
            <li key={c.label} className="flex items-center gap-1.5">
              <Icon name={c.icon} className="size-3.5" />
              {c.label}
            </li>
          ))}
        </ul>
        <div className="mt-auto flex items-end justify-between gap-3 border-t border-line pt-4">
          <div>
            {quote ? (
              <>
                <p className="font-display text-2xl leading-none font-extrabold">{euro(quote.totalCents)}</p>
                <p className="mt-1 text-xs text-muted">
                  total pour {quote.days} jour{quote.days > 1 ? 's' : ''} · {euro(quote.pricePerDayCents)}/jour
                </p>
              </>
            ) : v.pricePerDayCents !== null ? (
              <>
                <p className="font-display text-2xl leading-none font-extrabold">
                  {euro(v.pricePerDayCents)}
                  <span className="text-sm font-semibold text-muted"> /jour</span>
                </p>
                <p className="mt-1 text-xs text-muted">Choisissez vos dates pour le prix total</p>
              </>
            ) : (
              <>
                <p className="font-display text-lg leading-none font-extrabold">Tarif sur demande</p>
                <p className="mt-1 text-xs text-muted">Contactez l’agence pour un devis</p>
              </>
            )}
          </div>
          {v.pricePerDayCents === null ? (
            <span className="btn btn-outline btn-sm" aria-hidden="true">
              Voir <Icon name="arrow" className="size-3.5" />
            </span>
          ) : available === false ? (
            <Badge tone="danger">Indisponible à ces dates</Badge>
          ) : (
            <span className="btn btn-dark btn-sm transition group-hover:bg-lime group-hover:text-ink" aria-hidden="true">
              {available ? 'Choisir' : 'Voir'} <Icon name="arrow" className="size-3.5" />
            </span>
          )}
        </div>
      </div>
    </article>
  );
}
