import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { HandoverDone } from '@/components/HandoverDone';
import { HandoverWizard } from '@/components/HandoverWizard';
import { Panel } from '@/components/admin';
import { requireUser } from '@/lib/auth';
import { getStore } from '@/lib/db';
import { departureBlockers } from '@/lib/finance';
import { STATUS_LABEL } from '@/lib/format';

export const metadata: Metadata = { title: 'Départ du véhicule' };

/** Départ d'un véhicule, étape par étape, sur téléphone. */
export default async function DeparturePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  await requireUser('agent');
  const { id } = await params;
  const db = await getStore().read();
  const res = db.reservations.find((r) => r.id === id);
  if (!res) notFound();
  const sp = await searchParams;
  if (sp.ok && res.departure) return <HandoverDone mode="depart" id={res.id} line={`${res.vehicleId} ${res.vehicleName} · ${res.customer.name} · ${res.number}`} failedPhotos={Math.min(6, Number(sp.photos) || 0)} due={undefined} />;
  if (res.status !== 'confirmee' || res.departure) {
    return (
      <Panel className="mx-auto max-w-lg text-center">
        <h1 className="text-xl font-extrabold">Départ impossible pour l’instant</h1>
        <p className="mt-2 text-sm text-muted">
          {res.departure ? 'Le départ de cette location est déjà enregistré.' : `La réservation ${res.number} est « ${STATUS_LABEL[res.status]} » : seule une réservation confirmée peut partir.`}
        </p>
        <Link href={`/admin/reservations/${res.id}`} className="btn btn-dark mt-5">
          Ouvrir la fiche
        </Link>
      </Panel>
    );
  }
  // Paiement et caution se règlent sur la fiche ; les papiers et les signatures se font dans le parcours.
  const moneyBlockers = departureBlockers(res, db.payments, db.deposits, Date.now()).filter((b) => !/Permis|identité|Contrat/.test(b));
  return (
    <HandoverWizard
      mode="depart"
      id={res.id}
      number={res.number}
      vehicle={`${res.vehicleId} ${res.vehicleName}`}
      customer={res.customer.name}
      phone={res.customer.phone}
      moneyBlockers={moneyBlockers}
      licenseChecked={res.dossier.licenseChecked}
      idChecked={res.dossier.idChecked}
      contractSigned={!!res.contract?.signedAt}
      departureKm={null}
      departureFuel={null}
      includedKm={res.quote.includedKm}
      extraKmCents={res.quote.extraKmCents}
      saved={res.contract?.fields ?? {}}
    />
  );
}
