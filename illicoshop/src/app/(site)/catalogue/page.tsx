import type { Metadata } from 'next';
import Link from 'next/link';
import { pageMeta } from '@/lib/seo';
import { Listing } from '@/components/Listing';

export const metadata: Metadata = pageMeta({
  title: 'Location utilitaire Toulouse : tous nos véhicules',
  description: 'Fourgons et camions à louer à Toulouse. Indiquez vos dates : disponibilité et prix total de chaque utilitaire, sans surprise. Réservation en ligne.',
  path: '/catalogue',
  image: '/vehicles/peugeot-boxer-1.jpg',
});

const INTRO = (
  <>
    <h2>Fourgons, camion avec hayon et camions porteurs</h2>
    <p>
      Retrouvez ici tous les véhicules utilitaires à louer à l’agence IllicoShop de Toulouse. Indiquez vos dates de départ et de retour : chaque véhicule affiche sa disponibilité et son prix total pour la période choisie.
      Les véhicules marqués « tarif sur demande » se réservent en contactant l’agence.
    </p>
    <ul>
      <li>
        <Link href="/location-fourgon-toulouse">Fourgons</Link> : polyvalents, ils se conduisent avec le permis B.
      </li>
      <li>
        <Link href="/location-camion-hayon-toulouse">Camion caisse avec hayon</Link> : le véhicule du déménagement, pour les charges lourdes.
      </li>
      <li>
        <Link href="/location-camion-toulouse">Camions porteurs</Link> : pour les très gros volumes, avec un permis C1 ou C.
      </li>
    </ul>
    <p>
      Besoin d’aide pour choisir ? Lisez <Link href="/guide/quel-utilitaire-choisir">quel utilitaire choisir</Link> ou nos conseils pour <Link href="/location-utilitaire-demenagement-toulouse">un déménagement</Link>.
    </p>
  </>
);

export default async function CataloguePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return <Listing sp={await searchParams} path="/catalogue" title="Utilitaires à louer à Toulouse" categories={['fourgon', 'caisse_hayon', 'camion']} emptyText="Aucun véhicule ne correspond à cette catégorie pour le moment." intro={INTRO} />;
}
