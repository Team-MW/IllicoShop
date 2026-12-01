import Link from 'next/link';
import { Icon } from './Icon';
import { OrConfirm } from './Badge';
import { GUIDE_PAGES, RENTAL_PAGES } from '@/content/links';
import type { Settings } from '@/lib/types';

const NAV = [
  { href: '/catalogue', label: 'Utilitaires' },
  { href: '/remorques', label: 'Remorques' },
  { href: '/avec-chauffeur', label: 'Avec chauffeur' },
  { href: '/agence', label: 'L’agence' },
  { href: '/guide', label: 'Guides' },
  { href: '/faq', label: 'FAQ' },
];

export function Logo({ className = '' }: { className?: string }) {
  return (
    <Link href="/" className={`inline-flex items-center gap-2 font-display text-xl font-extrabold tracking-tight ${className}`} aria-label="IllicoShop, accueil">
      <span className="flex size-8 items-center justify-center rounded-lg bg-lime text-ink">
        <Icon name="bolt" className="size-4.5 fill-current stroke-0" />
      </span>
      <span>
        illico<span className="text-lime">shop</span>
      </span>
    </Link>
  );
}

export function Header({ trailers = false }: { trailers?: boolean }) {
  // Le lien « Remorques » n'apparaît que s'il y a réellement des remorques à louer.
  const nav = NAV.filter((n) => n.href !== '/remorques' || trailers);
  return (
    <header className="on-dark sticky top-0 z-40 border-b border-ink-line bg-ink text-white">
      <div className="container-page flex h-16 items-center justify-between gap-6">
        <Logo />
        <nav className="hidden items-center gap-7 text-sm font-medium text-white/80 lg:flex" aria-label="Navigation principale">
          {nav.map((n) => (
            <Link key={n.href} href={n.href} className="transition hover:text-lime">
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-3">
          <Link href="/suivi" className="btn btn-sm hidden border border-white/25 text-white hover:border-lime hover:text-lime sm:inline-flex">
            Suivre ma réservation
          </Link>
          <details className="group lg:hidden">
            <summary className="flex size-11 cursor-pointer list-none items-center justify-center rounded-full border border-white/25 [&::-webkit-details-marker]:hidden" aria-label="Menu">
              <Icon name="menu" className="size-5 group-open:hidden" />
              <Icon name="x" className="hidden size-5 group-open:block" />
            </summary>
            <nav className="absolute inset-x-0 top-16 flex flex-col border-b border-ink-line bg-ink px-2 pt-1 pb-3 shadow-2xl" aria-label="Navigation mobile">
              {[...nav, { href: '/suivi', label: 'Suivre ma réservation' }].map((n) => (
                <Link key={n.href} href={n.href} className="rounded-xl px-4 py-3.5 text-base font-medium hover:bg-white/10">
                  {n.label}
                </Link>
              ))}
            </nav>
          </details>
        </div>
      </div>
    </header>
  );
}

const AREAS = ['Toulouse', 'Blagnac', 'Tournefeuille', 'Cornebarrieu', 'Pibrac', 'Plaisance-du-Touch'];
const FOOTER_TITLE = 'mb-4 font-sans text-xs font-bold tracking-[0.18em] text-white/50 uppercase';

export function Footer({ settings }: { settings: Settings }) {
  const a = settings.agency;
  const list = 'space-y-1 text-sm text-white/80 sm:space-y-2.5';
  return (
    <footer className="on-dark mt-16 bg-ink text-white sm:mt-24">
      <div className="container-page">
        <div className="flex flex-col items-start gap-5 border-b border-ink-line py-10 sm:py-12 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <Logo />
            <p className="mt-4 max-w-xl text-sm leading-relaxed text-white/70">
              IllicoShop, <strong className="text-white">location d’utilitaires à Toulouse</strong> : fourgons, camion avec hayon et camions porteurs à louer à la journée, avec le prix total affiché avant de réserver.
            </p>
          </div>
          <Link href="/catalogue" className="btn btn-primary btn-lg w-full shrink-0 whitespace-normal sm:w-auto">
            Voir les véhicules disponibles <Icon name="arrow" className="size-4" />
          </Link>
        </div>

        <div className="grid gap-9 py-10 sm:grid-cols-2 sm:py-12 lg:grid-cols-4">
          <nav aria-label="Location à Toulouse">
            <h2 className={FOOTER_TITLE}>Louer à Toulouse</h2>
            <ul className={list}>
              <li>
                <Link href="/catalogue" className="tap hover:text-lime">
                  Tous les utilitaires
                </Link>
              </li>
              {RENTAL_PAGES.map((n) => (
                <li key={n.href}>
                  <Link href={n.href} className="tap hover:text-lime">
                    {n.label}
                  </Link>
                </li>
              ))}
              <li>
                <Link href="/avec-chauffeur" className="tap hover:text-lime">
                  Utilitaire avec chauffeur
                </Link>
              </li>
            </ul>
          </nav>

          <nav aria-label="Guides et aide">
            <h2 className={FOOTER_TITLE}>Guides et aide</h2>
            <ul className={list}>
              {GUIDE_PAGES.map((g) => (
                <li key={g.href}>
                  <Link href={g.href} className="tap hover:text-lime">
                    {g.label}
                  </Link>
                </li>
              ))}
              <li>
                <Link href="/faq" className="tap hover:text-lime">
                  Questions fréquentes
                </Link>
              </li>
              <li>
                <Link href="/suivi" className="tap hover:text-lime">
                  Suivre ma réservation
                </Link>
              </li>
            </ul>
          </nav>

          <div>
            <h2 className={FOOTER_TITLE}>L’agence</h2>
            <address className="space-y-2 text-sm leading-relaxed text-white/80 not-italic">
              <p>
                <strong className="text-white">{a.name}</strong>
                <br />
                {a.address}
                <br />
                {a.zip} {a.city}
              </p>
              <p>
                Téléphone : {a.phone ? <a href={`tel:${a.phone.replace(/\s/g, '')}`} className="hover:text-lime">{a.phone}</a> : <OrConfirm value={null} />}
                <br />
                E-mail : {a.email ? <a href={`mailto:${a.email}`} className="hover:text-lime">{a.email}</a> : <OrConfirm value={null} />}
                <br />
                Horaires : <OrConfirm value={a.hours} />
              </p>
            </address>
            <Link href="/agence" className="tap mt-2 text-sm font-semibold text-lime hover:underline">
              Accès et informations pratiques
            </Link>
          </div>

          <div>
            <h2 className={FOOTER_TITLE}>Secteur desservi</h2>
            <p className="text-sm leading-relaxed text-white/80">Agence située dans l’ouest de l’agglomération toulousaine, pratique depuis :</p>
            <ul className="mt-3 flex flex-wrap gap-1.5">
              {AREAS.map((c) => (
                <li key={c} className="rounded-md border border-white/15 px-2.5 py-1 text-xs font-medium text-white/80">
                  {c}
                </li>
              ))}
            </ul>
            <Link href="/location-utilitaire-toulouse" className="tap mt-3 text-sm font-semibold text-lime hover:underline">
              Louer un utilitaire à Toulouse
            </Link>
          </div>
        </div>
      </div>

      <div className="border-t border-ink-line">
        <div className="container-page flex flex-col gap-3 py-5 text-xs text-white/50 lg:flex-row lg:items-center lg:justify-between">
          <p>
            © {new Date().getFullYear()} {a.name} · Location d’utilitaires à Toulouse. Photos d’illustration non contractuelles, sous licence libre (crédits sur chaque fiche).
          </p>
          <ul className="flex flex-wrap gap-x-5 gap-y-1">
            {[
              ['/conditions', 'Conditions de location'],
              ['/confidentialite', 'Confidentialité'],
              ['/mentions-legales', 'Mentions légales'],
              ['/admin', 'Espace agence'],
            ].map(([href, label]) => (
              <li key={href}>
                <Link href={href} className="tap hover:text-lime">
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </footer>
  );
}
