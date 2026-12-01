import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { RowLink } from '@/components/RowLink';
import { SearchBox } from '@/components/SearchBox';
import { fold, matches } from '@/lib/search';
import { Badge } from '@/components/Badge';
import { Empty, PageHeader, Panel } from '@/components/admin';
import { getStore } from '@/lib/db';
import { cleanupExpired } from '@/lib/services';
import { computeTotals } from '@/lib/finance';
import { STATUS_LABEL, STATUS_TONE, euro } from '@/lib/format';
import { fmtShortDateTime } from '@/lib/time';
import type { ReservationStatus } from '@/lib/types';

export const metadata: Metadata = { title: 'Réservations' };

export default async function ReservationsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const db = (await getStore().read());
  const statut = (Object.keys(STATUS_LABEL) as ReservationStatus[]).find((s) => s === sp.statut) ?? null;
  const q = (sp.q ?? '').trim().slice(0, 80);
  const counts = db.reservations.reduce<Record<string, number>>((acc, r) => ((acc[r.status] = (acc[r.status] ?? 0) + 1), acc), {});
  const statusHref = (s: string) => `/admin/reservations?${new URLSearchParams({ ...(q ? { q } : {}), ...(s ? { statut: s } : {}) })}`;
  const rows = db.reservations
    .filter((r) => (!statut || r.status === statut) && (!q || matches(fold([r.number, r.number.slice(-4), r.customer.name, r.customer.email, r.customer.phone, r.customer.phone.replace(/\D/g, ''), r.vehicleName, r.vehicleId, STATUS_LABEL[r.status], fmtShortDateTime(r.startUtc), r.internalNote ?? ''].join(' ')), q)))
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
        <div className="mb-5 space-y-3">
          <Suspense fallback={<div className="h-12 rounded-xl border border-line bg-white" />}>
            <SearchBox placeholder="Numéro, client, téléphone, véhicule…" label="Rechercher une réservation" />
          </Suspense>
          <nav className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0" aria-label="Filtrer par statut">
            <Link href={statusHref('')} aria-current={!statut ? 'true' : undefined} className={`btn btn-sm ${!statut ? 'btn-dark' : 'btn-outline'}`}>
              Toutes ({db.reservations.length})
            </Link>
            {(Object.entries(STATUS_LABEL) as [ReservationStatus, string][])
              .filter(([k]) => counts[k] || k === statut)
              .map(([k, v]) => (
                <Link key={k} href={statusHref(k)} aria-current={statut === k ? 'true' : undefined} className={`btn btn-sm ${statut === k ? 'btn-dark' : 'btn-outline'}`}>
                  {v} ({counts[k] ?? 0})
                </Link>
              ))}
          </nav>
        </div>
        {rows.length ? (
          <>
          <ul className="space-y-3 sm:hidden">
            {rows.map((r) => {
              const t = computeTotals(r, db.payments);
              return (
                <li key={r.id}>
                  <Link href={`/admin/reservations/${r.id}`} className="block rounded-xl border border-line p-4 active:bg-paper">
                    <span className="flex items-start justify-between gap-3">
                      <span className="font-display text-lg leading-tight font-extrabold">{r.number}</span>
                      <Badge tone={STATUS_TONE[r.status]}>{STATUS_LABEL[r.status]}</Badge>
                    </span>
                    <span className="mt-1.5 block text-sm font-semibold">{r.customer.name}</span>
                    <span className="block text-sm text-muted">{r.vehicleName}</span>
                    <span className="mt-2 block text-xs text-muted">
                      {fmtShortDateTime(r.startUtc)} → {fmtShortDateTime(r.endUtc)}
                    </span>
                    <span className="mt-2 flex items-center justify-between border-t border-line pt-2 text-sm">
                      <span className="font-semibold">{euro(t.totalCents)}</span>
                      <span className={t.dueCents > 0 ? 'font-semibold text-red-700' : 'text-muted'}>{t.dueCents > 0 ? `Reste ${euro(t.dueCents)}` : 'Soldé'}</span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
          <div className="hidden overflow-x-auto sm:block">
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
                    <RowLink key={r.id} href={`/admin/reservations/${r.id}`}>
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
                    </RowLink>
                  );
                })}
              </tbody>
            </table>
          </div>
          </>
        ) : (
          <Empty>Aucune réservation ne correspond.</Empty>
        )}
      </Panel>
    </>
  );
}
