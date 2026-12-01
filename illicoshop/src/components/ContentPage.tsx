import Link from 'next/link';
import { Suspense } from 'react';
import { SearchBox } from './SearchBox';
import { Icon } from './Icon';
import { Breadcrumbs, type Crumb } from './Seo';
import { VehicleCard } from './VehicleCard';
import { GUIDE_PAGES, RENTAL_PAGES } from '@/content/links';
import { getStore } from '@/lib/db';
import { defaultPeriod, periodQuery, readPeriod } from '@/lib/period';
import { offerFor } from '@/lib/site';
import type { VehicleCategory } from '@/lib/types';

/** En-tête commun aux pages de contenu : fil d'Ariane, titre principal (H1) et chapeau. */
export function ContentHero({ crumbs, eyebrow, title, intro, children }: { crumbs: Crumb[]; eyebrow: string; title: string; intro: string; children?: React.ReactNode }) {
  return (
    <section className="on-dark bg-ink pt-5 pb-10 text-white sm:pt-8 sm:pb-14">
      <div className="container-page max-w-4xl">
        <Breadcrumbs items={crumbs} dark />
        <p className="mt-5 text-xs font-bold tracking-[0.18em] text-lime uppercase sm:mt-8">{eyebrow}</p>
        <h1 className="mt-2 text-3xl leading-tight font-extrabold sm:text-5xl">{title}</h1>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-white/70 sm:text-lg">{intro}</p>
        {children}
      </div>
    </section>
  );
}

export function HeroActions() {
  return (
    <div className="mt-6 flex flex-wrap gap-3">
      <Link href="/catalogue" className="btn btn-primary btn-lg">
        Voir les disponibilités <Icon name="arrow" className="size-4" />
      </Link>
      <Link href="/agence" className="btn btn-lg border border-white/25 text-white hover:border-lime hover:text-lime">
        Contacter l’agence
      </Link>
    </div>
  );
}

/** Véhicules publiés d'une ou plusieurs catégories, avec leur prix pour une journée type. */
export async function VehicleGrid({ categories, title, emptyText }: { categories: VehicleCategory[]; title: string; /** Affiché quand aucun véhicule de la catégorie n'est en ligne. */ emptyText?: string }) {
  const db = await getStore().read();
  const now = Date.now();
  const period = readPeriod({}, now);
  const q = periodQuery(defaultPeriod(now));
  const vehicles = db.vehicles.filter((v) => v.status === 'publie' && categories.includes(v.category)).sort((a, b) => Number(b.pricePerDayCents !== null) - Number(a.pricePerDayCents !== null));
  if (!vehicles.length) {
    if (!emptyText) return null;
    return (
      <section className="container-page mt-10 sm:mt-14">
        <div className="card flex flex-col items-start gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="max-w-2xl text-sm leading-relaxed text-ink/80">{emptyText}</p>
          <Link href="/agence" className="btn btn-dark shrink-0">
            Contacter l’agence <Icon name="arrow" className="size-4" />
          </Link>
        </div>
      </section>
    );
  }
  return (
    <section className="container-page mt-10 sm:mt-14" aria-labelledby="vehicules-titre">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <h2 id="vehicules-titre" className="text-2xl font-extrabold sm:text-3xl">
          {title}
        </h2>
        <Suspense fallback={<div className="h-12 rounded-xl border border-line bg-white sm:w-96" />}>
          <SearchBox to="/catalogue" placeholder="Modèle, volume, hayon, permis…" label="Rechercher un véhicule dans tout le catalogue" className="sm:w-96" />
        </Suspense>
      </div>
      <div className="mt-6 grid gap-5 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3">
        {vehicles.map((v, i) => (
          <VehicleCard key={v.id} vehicle={v} {...offerFor(db, v, period)} href={`/vehicule/${v.id}?${q}`} priority={i === 0} />
        ))}
      </div>
    </section>
  );
}

export function Prose({ children }: { children: React.ReactNode }) {
  return <div className="prose-page container-page max-w-3xl">{children}</div>;
}

/** Bandeau d'appel à l'action en bas de page. */
export function BookingCta({ title = 'Prêt à réserver ?', text = 'Choisissez vos dates : les véhicules disponibles s’affichent avec leur prix total, sans engagement.' }: { title?: string; text?: string }) {
  return (
    <section className="container-page mt-12 max-w-4xl sm:mt-16">
      <div className="on-dark flex flex-col items-start gap-5 rounded-3xl bg-ink p-6 text-white sm:flex-row sm:items-center sm:justify-between sm:p-9">
        <div>
          <h2 className="text-2xl font-extrabold">{title}</h2>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-white/70">{text}</p>
        </div>
        <Link href="/catalogue" className="btn btn-primary btn-lg shrink-0">
          Voir les véhicules <Icon name="arrow" className="size-4" />
        </Link>
      </div>
    </section>
  );
}

/** Maillage interne : liens vers les autres pages de location et les guides. */
export function RelatedLinks({ current }: { current: string }) {
  const rentals = RENTAL_PAGES.filter((p) => p.href !== current);
  const guides = GUIDE_PAGES.filter((p) => p.href !== current);
  return (
    <section className="container-page mt-12 max-w-4xl sm:mt-16" aria-labelledby="aller-plus-loin">
      <h2 id="aller-plus-loin" className="text-xl font-extrabold">
        Pour aller plus loin
      </h2>
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <ul className="card divide-y divide-line">
          {rentals.map((p) => (
            <li key={p.href}>
              <Link href={p.href} className="flex min-h-12 items-center justify-between gap-3 px-5 py-3 text-sm font-semibold hover:bg-paper">
                {p.label} <Icon name="arrow" className="size-4 text-muted" />
              </Link>
            </li>
          ))}
        </ul>
        <ul className="card divide-y divide-line">
          {guides.map((p) => (
            <li key={p.href}>
              <Link href={p.href} className="flex min-h-12 items-center justify-between gap-3 px-5 py-3 text-sm font-semibold hover:bg-paper">
                {p.label} <Icon name="arrow" className="size-4 text-muted" />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/** Questions-réponses d'une page, avec leurs données structurées. */
export function PageFaq({ items }: { items: [string, string][] }) {
  return (
    <section className="container-page mt-12 max-w-3xl sm:mt-16" aria-labelledby="questions">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: items.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) }).replace(/</g, '\\u003c'),
        }}
      />
      <h2 id="questions" className="text-2xl font-extrabold">
        Questions fréquentes
      </h2>
      <div className="mt-5 space-y-3">
        {items.map(([q, a]) => (
          <details key={q} className="card group overflow-hidden">
            <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 font-bold sm:px-6 [&::-webkit-details-marker]:hidden">
              {q}
              <span className="text-2xl leading-none font-normal text-muted transition group-open:rotate-45" aria-hidden="true">
                +
              </span>
            </summary>
            <p className="px-5 pb-5 text-sm leading-relaxed text-ink/80 sm:px-6">{a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
