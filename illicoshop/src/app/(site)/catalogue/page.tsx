import type { Metadata } from 'next';
import Link from 'next/link';
import { pageMeta } from '@/lib/seo';
import { Listing } from '@/components/Listing';

export const metadata: Metadata = pageMeta({
  title: 'Utilitaires à louer à Colomiers : fourgons et camions',
  description: 'Tous nos utilitaires à louer à Colomiers, près de Toulouse : fourgons, camion avec hayon, camions porteurs. Disponibilité et prix total selon vos dates.',
  path: '/catalogue',
  image: '/vehicles/peugeot-boxer-1.jpg',
});

const INTRO = (
  <>
    <h2>Fourgons, camion avec hayon et camions porteurs</h2>
    <p>
      Retrouvez ici tous les véhicules utilitaires à louer à l’agence IllicoShop de Colomiers, près de Toulouse. Indiquez vos dates de départ et de retour : chaque véhicule affiche sa disponibilité et son prix total pour la période choisie.
      Les véhicules marqués « tarif sur demande » se réservent en contactant l’agence.
    </p>
    <ul>
      <li>
        <Link href="/location-fourgon">Fourgons</Link> : polyvalents, ils se conduisent avec le permis B.
      </li>
      <li>
        <Link href="/location-camion-hayon">Camion caisse avec hayon</Link> : le véhicule du déménagement, pour les charges lourdes.
      </li>
      <li>
        <Link href="/location-camion">Camions porteurs</Link> : pour les très gros volumes, avec un permis C1 ou C.
      </li>
    </ul>
    <p>
      Besoin d’aide pour choisir ? Lisez <Link href="/guide/quel-utilitaire-choisir">quel utilitaire choisir</Link> ou nos conseils pour <Link href="/location-utilitaire-demenagement">un déménagement</Link>.
    </p>
  </>
);

export default async function CataloguePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return <Listing sp={await searchParams} path="/catalogue" title="Utilitaires à louer à Colomiers" categories={['fourgon', 'caisse_hayon', 'camion']} emptyText="Aucun véhicule ne correspond à cette catégorie pour le moment." intro={INTRO} />;
}
