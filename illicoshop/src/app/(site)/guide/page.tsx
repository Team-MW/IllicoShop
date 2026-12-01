import Link from 'next/link';
import { BookingCta, ContentHero } from '@/components/ContentPage';
import { Icon } from '@/components/Icon';
import { GUIDE_PAGES, RENTAL_PAGES } from '@/content/links';
import { pageMeta } from '@/lib/seo';

export const metadata = pageMeta({
  title: 'Guides de la location d’utilitaire à Toulouse',
  description: 'Nos guides pour louer un utilitaire à Toulouse sereinement : choisir le bon volume, connaître le permis nécessaire, comprendre la caution, préparer son départ.',
  path: '/guide',
});

export default function GuidesPage() {
  return (
    <>
      <ContentHero crumbs={[{ label: 'Guides' }]} eyebrow="Guides pratiques" title="Tout savoir pour louer un utilitaire à Toulouse" intro="Des réponses claires aux questions que l’on se pose avant de louer un fourgon ou un camion : volume, permis, caution, organisation." />
      <div className="container-page mt-10 max-w-4xl">
        <ul className="grid gap-4 sm:grid-cols-2">
          {GUIDE_PAGES.map((g) => (
            <li key={g.href}>
              <Link href={g.href} className="card flex h-full flex-col gap-2 p-6 transition hover:-translate-y-0.5 hover:shadow-xl">
                <h2 className="text-xl font-extrabold">{g.label}</h2>
                <p className="text-sm leading-relaxed text-muted">{g.summary}</p>
                <span className="mt-auto flex items-center gap-1.5 pt-2 text-sm font-semibold">
                  Lire le guide <Icon name="arrow" className="size-4" />
                </span>
              </Link>
            </li>
          ))}
        </ul>
        <h2 className="mt-12 text-xl font-extrabold">Nos locations</h2>
        <ul className="mt-4 flex flex-wrap gap-2">
          {RENTAL_PAGES.map((p) => (
            <li key={p.href}>
              <Link href={p.href} className="btn btn-outline btn-sm">
                {p.label}
              </Link>
            </li>
          ))}
        </ul>
      </div>
      <BookingCta />
    </>
  );
}
