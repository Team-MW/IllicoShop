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

export function Footer({ settings }: { settings: Settings }) {
  const a = settings.agency;
  return (
    <footer className="on-dark mt-16 bg-ink text-white sm:mt-24">
      <div className="container-page grid gap-8 py-10 sm:grid-cols-2 sm:gap-10 sm:py-14 lg:grid-cols-4">
        <div className="space-y-4">
          <Logo />
          <p className="max-w-xs text-sm leading-relaxed text-white/60">Location de véhicules utilitaires à Toulouse.</p>
        </div>
        <div>
          <h2 className="mb-4 font-sans text-xs font-bold tracking-[0.18em] text-white/50 uppercase">Louer</h2>
          <ul className="space-y-1 text-sm text-white/80 sm:space-y-2.5">
            <li>
              <Link href="/catalogue" className="tap hover:text-lime">
                Tous les utilitaires
              </Link>
            </li>
            {RENTAL_PAGES.map((n) => (
              <li key={n.href}>
                <Link href={n.href} className="tap hover:text-lime">
                  {n.short}
                </Link>
              </li>
            ))}
            <li>
              <Link href="/avec-chauffeur" className="tap hover:text-lime">
                Avec chauffeur
              </Link>
            </li>
            <li>
              <Link href="/suivi" className="tap hover:text-lime">
                Suivre ma réservation
              </Link>
            </li>
          </ul>
        </div>
        <div>
          <h2 className="mb-4 font-sans text-xs font-bold tracking-[0.18em] text-white/50 uppercase">L’agence</h2>
          <ul className="space-y-1 text-sm text-white/80 sm:space-y-2.5">
            <li>
              {a.address}
              <br />
              {a.zip} {a.city}
            </li>
            <li>
              Téléphone : <OrConfirm value={a.phone} />
            </li>
            <li>
              E-mail : <OrConfirm value={a.email} />
            </li>
            <li>
              Horaires : <OrConfirm value={a.hours} />
            </li>
          </ul>
        </div>
        <div>
          <h2 className="mb-4 font-sans text-xs font-bold tracking-[0.18em] text-white/50 uppercase">Guides et informations</h2>
          <ul className="space-y-1 text-sm text-white/80 sm:space-y-2.5">
            {[
              ...GUIDE_PAGES.map((g) => [g.href, g.label] as const),
              ['/faq', 'Questions fréquentes'],
              ['/conditions', 'Conditions de location'],
              ['/confidentialite', 'Confidentialité'],
              ['/mentions-legales', 'Mentions légales'],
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
      <div className="border-t border-ink-line">
        <div className="container-page flex flex-col gap-2 py-5 text-xs text-white/50 sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {new Date().getFullYear()} {a.name}. Photos d’illustration non contractuelles, sous licence libre (crédits sur chaque fiche).
          </p>
          <Link href="/admin" className="tap hover:text-lime">
            Espace agence
          </Link>
        </div>
      </div>
    </footer>
  );
}
