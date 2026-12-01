import type { Metadata } from 'next';
import Link from 'next/link';
import { AdminReservationForm } from '@/components/AdminReservationForm';
import { Empty, PageHeader, Panel } from '@/components/admin';
import { requireUser } from '@/lib/auth';
import { getStore } from '@/lib/db';
import { defaultPeriod } from '@/lib/period';

export const metadata: Metadata = { title: 'Nouvelle réservation' };

export default async function NewReservationPage() {
  await requireUser('agent');
  const db = await getStore().read();
  // Tous les véhicules confirmés du parc, publiés ou non : l'agence peut louer un véhicule absent du site.
  const vehicles = db.vehicles
    .filter((v) => v.confirmed)
    .map((v) => ({ id: v.id, name: v.name, priceCents: v.pricePerDayCents, depositCents: v.depositCents, published: v.status === 'publie' }));
  const options = db.options.filter((o) => o.active && o.priceCents !== null).map((o) => ({ id: o.id, label: o.label, priceCents: o.priceCents!, mode: o.mode }));
  const def = defaultPeriod(Date.now());
  return (
    <>
      <PageHeader title="Nouvelle réservation" subtitle="Saisie manuelle : client au comptoir ou au téléphone. Aucun paiement en ligne n’est exigé.">
        <Link href="/admin/reservations" className="btn btn-outline btn-sm">
          ← Réservations
        </Link>
      </PageHeader>
      {vehicles.length ? (
        <AdminReservationForm vehicles={vehicles} options={options} debut={def.debut} fin={def.fin} />
      ) : (
        <Panel>
          <Empty>Aucun véhicule confirmé dans le parc.</Empty>
        </Panel>
      )}
    </>
  );
}
