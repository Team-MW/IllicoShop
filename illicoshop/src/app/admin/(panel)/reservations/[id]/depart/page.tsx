import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { HandoverDone } from '@/components/HandoverDone';
import { HandoverWizard } from '@/components/HandoverWizard';
import { Panel } from '@/components/admin';
import { requireUser } from '@/lib/auth';
import { getStore } from '@/lib/db';
import { computeTotals, currentDeposit, depositView } from '@/lib/finance';
import { STATUS_LABEL } from '@/lib/format';
import { vehicleStillOut } from '@/lib/services';

export const metadata: Metadata = { title: 'Départ du véhicule' };

/** Départ d'un véhicule, étape par étape, sur téléphone. */
export default async function DeparturePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  await requireUser('agent');
  const { id } = await params;
  const db = await getStore().read();
  const res = db.reservations.find((r) => r.id === id);
  if (!res) notFound();
  const sp = await searchParams;
  if (sp.ok && res.departure) return <HandoverDone mode="depart" id={res.id} line={`${res.vehicleId} ${res.vehicleName} · ${res.customer.name} · ${res.number}`} failedPhotos={Math.min(10, Number(sp.photos) || 0)} due={undefined} />;
  if (!['attente_validation', 'confirmee'].includes(res.status) || res.departure) {
    return (
      <Panel className="mx-auto max-w-lg text-center">
        <h1 className="text-xl font-extrabold">Départ impossible pour l’instant</h1>
        <p className="mt-2 text-sm text-muted">
          {res.departure ? 'Le départ de cette location est déjà enregistré.' : `La réservation ${res.number} est « ${STATUS_LABEL[res.status]} » : elle ne peut pas partir.`}
        </p>
        <Link href={`/admin/reservations/${res.id}`} className="btn btn-dark mt-5">
          Ouvrir la fiche
        </Link>
      </Panel>
    );
  }
  // Ce qui doit être en règle avant de remettre les clés : tout se règle dans la première étape du parcours.
  const now = Date.now();
  const view = depositView(currentDeposit(res, db.deposits), now);
  const out = vehicleStillOut(db, res);
  const ready = {
    validated: res.status === 'confirmee',
    dueCents: computeTotals(res, db.payments).dueCents,
    depositCents: res.depositCents,
    deposit: (res.depositCents === 0 ? 'none' : view === 'authorized' ? 'ok' : view === 'expired' ? 'expired' : view === 'requested' || view === 'pending' ? 'requested' : 'missing') as 'ok' | 'none' | 'requested' | 'expired' | 'missing',
    stillOut: out ? { id: out.id, number: out.number, customer: out.customer.name } : null,
  };
  return (
    <HandoverWizard
      mode="depart"
      id={res.id}
      number={res.number}
      vehicle={`${res.vehicleId} ${res.vehicleName}`}
      customer={res.customer.name}
      phone={res.customer.phone}
      ready={ready}
      docPhotos={{ permis: (res.documents ?? []).filter((d) => d.kind === 'permis').length, identite: (res.documents ?? []).filter((d) => d.kind === 'identite').length }}
      customerInfo={{ licenseNumber: res.customer.licenseNumber ?? '', licenseDate: res.customer.licenseDate ?? '', licensePlace: res.customer.licensePlace ?? '', idNumber: res.customer.idNumber ?? '', address: res.customer.address ?? '', birthDate: res.customer.birthDate ?? '', birthPlace: res.customer.birthPlace ?? '' }}
      licenseChecked={res.dossier.licenseChecked}
      idChecked={res.dossier.idChecked}
      contractSigned={!!res.contract?.signedAt}
      departureKm={null}
      departureFuel={null}
      includedKm={res.quote.includedKm}
      extraKmCents={res.quote.extraKmCents}
      lateDays={0}
      pricePerDayCents={res.quote.pricePerDayCents}
      saved={res.contract?.fields ?? {}}
      rev={res.contract?.filledAt ?? 0}
    />
  );
}
