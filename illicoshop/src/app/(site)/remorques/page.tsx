import type { Metadata } from 'next';
import { Listing } from '@/components/Listing';
import { getStore } from '@/lib/db';
import { pageMeta } from '@/lib/seo';

export async function generateMetadata(): Promise<Metadata> {
  const hasTrailers = (await getStore().read()).vehicles.some((v) => v.status === 'publie' && v.category === 'remorque');
  // Tant qu'aucune remorque n'est publiée, la page est vide : on ne la propose pas aux moteurs de recherche.
  return pageMeta({ title: 'Location de remorque à Colomiers', description: 'Location de remorques à Colomiers, près de Toulouse.', path: '/remorques', index: hasTrailers });
}

export default async function RemorquesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return (
    <Listing
      sp={await searchParams}
      path="/remorques"
      title="Remorques à louer"
      categories={['remorque']}
      emptyText="Aucune remorque n’est proposée à la réservation en ligne pour le moment. Contactez l’agence pour connaître les possibilités."
    />
  );
}
