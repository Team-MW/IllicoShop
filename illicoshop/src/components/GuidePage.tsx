import { BookingCta, ContentHero, Prose, RelatedLinks } from './ContentPage';
import { JsonLd } from './Seo';
import { getConfig } from '@/lib/config';

/** Mise en page d'un guide : en-tête, texte, appel à l'action, liens, et données structurées « Article ». */
export function GuidePage({ path, title, intro, children }: { path: string; title: string; intro: string; children: React.ReactNode }) {
  const base = getConfig().publicUrl;
  return (
    <>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'Article',
          headline: title,
          description: intro,
          inLanguage: 'fr-FR',
          mainEntityOfPage: `${base}${path}`,
          author: { '@type': 'Organization', name: 'IllicoShop' },
          publisher: { '@type': 'Organization', name: 'IllicoShop' },
        }}
      />
      <ContentHero crumbs={[{ label: 'Guides', href: '/guide' }, { label: title }]} eyebrow="Guide pratique" title={title} intro={intro} />
      <div className="pt-2">
        <Prose>{children}</Prose>
      </div>
      <BookingCta />
      <RelatedLinks current={path} />
    </>
  );
}
