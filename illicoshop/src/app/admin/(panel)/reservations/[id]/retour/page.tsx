import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { HandoverDone } from '@/components/HandoverDone';
import { HandoverWizard } from '@/components/HandoverWizard';
import { Panel } from '@/components/admin';
import { requireUser } from '@/lib/auth';
import { getStore } from '@/lib/db';
import { STATUS_LABEL } from '@/lib/format';

export const metadata: Metadata = { title: 'Retour du véhicule' };

/** Retour d'un véhicule, étape par étape, sur téléphone. */
export default async function ReturnPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  await requireUser('agent');
  const { id } = await params;
  const db = await getStore().read();
  const res = db.reservations.find((r) => r.id === id);
  if (!res) notFound();
  const sp = await searchParams;
  if (sp.ok && res.return) return <HandoverDone mode="retour" id={res.id} line={`${res.vehicleId} ${res.vehicleName} · ${res.customer.name} · ${res.number}`} failedPhotos={Math.min(6, Number(sp.photos) || 0)} due={res.contract?.fields?.dc_total ?? null} />;
  if (res.status !== 'en_cours' || !res.departure) {
    return (
      <Panel className="mx-auto max-w-lg text-center">
        <h1 className="text-xl font-extrabold">Retour impossible pour l’instant</h1>
        <p className="mt-2 text-sm text-muted">
          {res.return ? 'Le retour de cette location est déjà enregistré.' : `La réservation ${res.number} est « ${STATUS_LABEL[res.status]} » : seule une location en cours peut être rendue.`}
        </p>
        <Link href={`/admin/reservations/${res.id}`} className="btn btn-dark mt-5">
          Ouvrir la fiche
        </Link>
      </Panel>
    );
  }
  return (
    <HandoverWizard
      mode="retour"
      id={res.id}
      number={res.number}
      vehicle={`${res.vehicleId} ${res.vehicleName}`}
      customer={res.customer.name}
      phone={res.customer.phone}
      moneyBlockers={[]}
      licenseChecked
      idChecked
      contractSigned
      departureKm={res.departure.km}
      departureFuel={res.departure.fuel}
      includedKm={res.quote.includedKm}
      extraKmCents={res.quote.extraKmCents}
      saved={res.contract?.fields ?? {}}
    />
  );
}
