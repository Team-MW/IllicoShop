import Link from 'next/link';
import { getConfig } from '@/lib/config';

/** Données structurées (schema.org) lues par les moteurs de recherche. Non exécutées : simple bloc de données. */
export function JsonLd({ data }: { data: Record<string, unknown> | Record<string, unknown>[] }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }} />;
}

export interface Crumb {
  label: string;
  href?: string;
}

/** Fil d'Ariane visible + sa version structurée pour les moteurs de recherche. */
export function Breadcrumbs({ items, dark = false }: { items: Crumb[]; dark?: boolean }) {
  const base = getConfig().publicUrl;
  const all: Crumb[] = [{ label: 'Accueil', href: '/' }, ...items];
  return (
    <>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: all.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.label, ...(c.href ? { item: `${base}${c.href}` } : {}) })),
        }}
      />
      <nav aria-label="Fil d’Ariane" className={`text-sm ${dark ? 'text-white/60' : 'text-muted'}`}>
        <ol className="flex flex-wrap items-center gap-x-1.5">
          {all.map((c, i) => (
            <li key={c.label} className="flex items-center gap-x-1.5">
              {i > 0 && <span aria-hidden="true">/</span>}
              {c.href ? (
                <Link href={c.href} className={`tap hover:underline ${dark ? 'hover:text-lime' : 'hover:text-ink'}`}>
                  {c.label}
                </Link>
              ) : (
                <span aria-current="page" className={dark ? 'text-white' : 'text-ink'}>
                  {c.label}
                </span>
              )}
            </li>
          ))}
        </ol>
      </nav>
    </>
  );
}
