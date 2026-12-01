import Link from 'next/link';
import { Badge } from '@/components/Badge';
import { Empty, PageHeader, Panel, Stat } from '@/components/admin';
import { paymentProviderName } from '@/lib/config';
import { getStore } from '@/lib/db';
import { cleanupExpired } from '@/lib/services';
import { STATUS_LABEL, STATUS_TONE } from '@/lib/format';
import { fmtDate, fmtTime, parisDayStart } from '@/lib/time';
import type { Reservation } from '@/lib/types';

function ResList({ items, when }: { items: Reservation[]; when: 'startUtc' | 'endUtc' }) {
  if (!items.length) return <Empty>Rien de prévu.</Empty>;
  return (
    <ul className="divide-y divide-line text-sm">
      {items.map((r) => (
        <li key={r.id}>
          <Link href={`/admin/reservations/${r.id}`} className="flex items-center justify-between gap-3 py-3 hover:underline">
            <span>
              <span className="font-semibold">{fmtTime(r[when])}</span> · {r.vehicleName}
              <span className="block text-xs text-muted">
                {r.number} · {r.customer.name}
              </span>
            </span>
            <Badge tone={STATUS_TONE[r.status]}>{STATUS_LABEL[r.status]}</Badge>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default async function DashboardPage() {
  const db = (await getStore().read());
  const now = Date.now();
  const dayStart = parisDayStart(now);
  const dayEnd = parisDayStart(now, 1);
  const today = (t: number) => t >= dayStart && t < dayEnd;
  const departures = db.reservations.filter((r) => today(r.startUtc) && ['attente_validation', 'confirmee', 'en_cours'].includes(r.status)).sort((a, b) => a.startUtc - b.startUtc);
  const unpaid = db.reservations.filter((r) => r.status === 'attente_paiement').length;
  const returns = db.reservations.filter((r) => today(r.endUtc) && ['confirmee', 'en_cours', 'terminee'].includes(r.status)).sort((a, b) => a.endUtc - b.endUtc);
  const pending = db.reservations.filter((r) => r.status === 'attente_validation').sort((a, b) => a.startUtc - b.startUtc);
  const late = db.reservations.filter((r) => r.status === 'en_cours' && r.endUtc < now);
  const alerts = db.alerts.filter((a) => !a.resolvedAt);
  const expiredDeposits = db.deposits.filter((d) => d.status === 'authorized' && d.expiresAt !== null && d.expiresAt <= now);
  const toReconcile = db.payments.filter((p) => !p.reconciled && p.status === 'succeeded').length + db.deposits.filter((d) => !d.reconciled).length;
  const provider = paymentProviderName();

  return (
    <>
      <PageHeader title="Tableau de bord" subtitle={`${fmtDate(now)}${unpaid ? ` · ${unpaid} demande${unpaid > 1 ? 's' : ''} en attente de paiement` : ''}`}>
        <Link href="/admin/reservations/nouvelle" className="btn btn-primary">
          Nouvelle réservation
        </Link>
      </PageHeader>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Stat label="À valider" value={pending.length} href="/admin/reservations?statut=attente_validation" />
        <Stat label="Locations en cours" value={db.reservations.filter((r) => r.status === 'en_cours').length} href="/admin/reservations?statut=en_cours" />
        <Stat label="Véhicules publiés" value={`${db.vehicles.filter((v) => v.status === 'publie').length} / ${db.vehicles.length}`} href="/admin/vehicules" />
        <Stat label="Paiement en ligne" value={<span className="text-lg sm:text-xl">{provider === 'stripe' ? 'Stripe' : 'Simulation'}</span>} href="/admin/finance" />
      </div>

      {(alerts.length > 0 || expiredDeposits.length > 0 || toReconcile > 0 || late.length > 0) && (
        <Panel title="Points d’attention" className="mt-6 border-amber-300 bg-amber-50">
          <ul className="space-y-2 text-sm">
            {alerts.map((a) => (
              <li key={a.id}>
                <Link href={`/admin/reservations/${a.reservationId}`} className="font-medium underline">
                  {a.message}
                </Link>
              </li>
            ))}
            {expiredDeposits.map((d) => (
              <li key={d.id}>
                <Link href={`/admin/reservations/${d.reservationId}`} className="font-medium underline">
                  Empreinte de caution expirée ({db.reservations.find((r) => r.id === d.reservationId)?.number}).
                </Link>
              </li>
            ))}
            {late.map((r) => (
              <li key={r.id}>
                <Link href={`/admin/reservations/${r.id}`} className="font-medium underline">
                  Retour en retard : {r.number} ({r.vehicleName}).
                </Link>
              </li>
            ))}
            {toReconcile > 0 && (
              <li>
                <Link href="/admin/finance" className="font-medium underline">
                  {toReconcile} écriture(s) TPE à rapprocher.
                </Link>
              </li>
            )}
          </ul>
        </Panel>
      )}

      <div className="mt-5 grid gap-4 sm:mt-6 sm:gap-6 lg:grid-cols-2">
        <Panel title="Départs du jour">
          <ResList items={departures} when="startUtc" />
        </Panel>
        <Panel title="Retours du jour">
          <ResList items={returns} when="endUtc" />
        </Panel>
        <Panel title="Réservations à valider" className="lg:col-span-2">
          {pending.length ? (
            <ul className="divide-y divide-line text-sm">
              {pending.map((r) => (
                <li key={r.id}>
                  <Link href={`/admin/reservations/${r.id}`} className="flex flex-wrap items-center justify-between gap-2 py-3 hover:underline">
                    <span className="font-semibold">
                      {r.number} · {r.vehicleName}
                    </span>
                    <span className="text-muted">
                      {r.customer.name} · départ le {fmtDate(r.startUtc)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <Empty>Aucune demande en attente.</Empty>
          )}
        </Panel>
      </div>
    </>
  );
}
