import type { Metadata } from 'next';
import { AdminReservationForm } from '@/components/AdminReservationForm';
import { Empty, PageHeader, Panel } from '@/components/admin';
import { getStore } from '@/lib/db';
import { euro } from '@/lib/format';
import { defaultPeriod } from '@/lib/period';

export const metadata: Metadata = { title: 'Nouvelle réservation' };

export default async function NewReservationPage() {
  const db = (await getStore().read());
  const vehicles = db.vehicles.filter((v) => v.status === 'publie' && v.pricePerDayCents !== null).map((v) => ({ id: v.id, label: `${v.id} · ${v.name} — ${euro(v.pricePerDayCents!)}/jour` }));
  const options = db.options.filter((o) => o.active && o.priceCents !== null).map((o) => ({ id: o.id, label: `${o.label} (${euro(o.priceCents!)}${o.mode === 'jour' ? '/jour' : ''})` }));
  const def = defaultPeriod(Date.now());
  return (
    <>
      <PageHeader title="Nouvelle réservation" subtitle="Pour un client au comptoir ou au téléphone. La disponibilité est revérifiée à l’enregistrement." />
      <Panel>{vehicles.length ? <AdminReservationForm vehicles={vehicles} options={options} debut={def.debut} fin={def.fin} /> : <Empty>Aucun véhicule publié avec un tarif.</Empty>}</Panel>
    </>
  );
}
