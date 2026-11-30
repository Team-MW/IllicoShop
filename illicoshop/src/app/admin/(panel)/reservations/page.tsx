import type { Metadata } from 'next';
import Link from 'next/link';
import { Badge } from '@/components/Badge';
import { Empty, PageHeader, Panel } from '@/components/admin';
import { getStore } from '@/lib/db';
import { computeTotals } from '@/lib/finance';
import { STATUS_LABEL, STATUS_TONE, euro } from '@/lib/format';
import { fmtShortDateTime } from '@/lib/time';
import type { ReservationStatus } from '@/lib/types';

export const metadata: Metadata = { title: 'Réservations' };

export default async function ReservationsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const db = (await getStore().read());
  const statut = (Object.keys(STATUS_LABEL) as ReservationStatus[]).find((s) => s === sp.statut) ?? null;
  const q = (sp.q ?? '').trim().toLowerCase();
  const rows = db.reservations
    .filter((r) => (!statut || r.status === statut) && (!q || [r.number, r.customer.name, r.customer.email, r.customer.phone, r.vehicleName, r.vehicleId].some((f) => f.toLowerCase().includes(q))))
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, 200);

  return (
    <>
      <PageHeader title="Réservations" subtitle={`${rows.length} affichée(s)`}>
        <Link href="/admin/reservations/nouvelle" className="btn btn-primary">
          Nouvelle réservation
        </Link>
      </PageHeader>
      <Panel>
        <form method="get" className="mb-5 flex flex-wrap items-end gap-3">
          <div className="min-w-48 flex-1">
            <label className="label" htmlFor="q">
              Recherche
            </label>
            <input id="q" name="q" defaultValue={sp.q ?? ''} className="input" placeholder="Numéro, client, véhicule…" />
          </div>
          <div>
            <label className="label" htmlFor="statut">
              Statut
            </label>
            <select id="statut" name="statut" defaultValue={statut ?? ''} className="input">
              <option value="">Tous</option>
              {Object.entries(STATUS_LABEL).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </div>
          <button className="btn btn-dark">Filtrer</button>
        </form>
        {rows.length ? (
          <div className="overflow-x-auto">
            <table className="table-admin">
              <thead>
                <tr>
                  <th>Numéro</th>
                  <th>Client</th>
                  <th>Véhicule</th>
                  <th>Période</th>
                  <th>Total</th>
                  <th>Reste dû</th>
                  <th>Statut</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const t = computeTotals(r, db.payments);
                  return (
                    <tr key={r.id}>
                      <td>
                        <Link href={`/admin/reservations/${r.id}`} className="font-semibold underline">
                          {r.number}
                        </Link>
                        <span className="block text-xs text-muted">{r.source === 'agence' ? 'Agence' : 'Site'}</span>
                      </td>
                      <td>
                        {r.customer.name}
                        <span className="block text-xs text-muted">{r.customer.phone}</span>
                      </td>
                      <td>{r.vehicleName}</td>
                      <td className="whitespace-nowrap">
                        {fmtShortDateTime(r.startUtc)}
                        <span className="block text-muted">→ {fmtShortDateTime(r.endUtc)}</span>
                      </td>
                      <td className="font-semibold">{euro(t.totalCents)}</td>
                      <td className={t.dueCents > 0 ? 'font-semibold text-red-700' : 'text-muted'}>{euro(t.dueCents)}</td>
                      <td>
                        <Badge tone={STATUS_TONE[r.status]}>{STATUS_LABEL[r.status]}</Badge>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty>Aucune réservation ne correspond.</Empty>
        )}
      </Panel>
    </>
  );
}
