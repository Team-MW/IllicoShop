import type { Metadata } from 'next';
import { Listing } from '@/components/Listing';

export const metadata: Metadata = {
  title: 'Utilitaires à louer',
  description: 'Fourgons, camions avec hayon et camions porteurs à louer à Colomiers : disponibilité et prix total selon vos dates.',
};

export default async function CataloguePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return <Listing sp={await searchParams} path="/catalogue" title="Utilitaires à louer" categories={['fourgon', 'caisse_hayon', 'camion']} emptyText="Aucun véhicule ne correspond à cette catégorie pour le moment." />;
}
