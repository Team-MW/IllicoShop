import type { Metadata } from 'next';
import { Listing } from '@/components/Listing';

export const metadata: Metadata = { title: 'Remorques à louer', description: 'Location de remorques à Colomiers.' };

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
