import type { Metadata } from 'next';
import Link from 'next/link';
import { RowLink } from '@/components/RowLink';
import { Badge } from '@/components/Badge';
import { Empty, PageHeader, Panel, Stat } from '@/components/admin';
import { ActionForm, SubmitButton } from '@/components/forms';
import { reconcileAction, resolveAlertAction, syncAction } from '../../actions';
import { requireUser, roleAtLeast } from '@/lib/auth';
import { paymentProviderName } from '@/lib/config';
import { getStore } from '@/lib/db';
import { depositView } from '@/lib/finance';
import { DEPOSIT_LABEL, DEPOSIT_TONE, METHOD_LABEL, PAYMENT_STATUS_LABEL, euro } from '@/lib/format';
import { fmtShortDateTime } from '@/lib/time';

export const metadata: Metadata = { title: 'Paiements et cautions' };

export default async function FinancePage() {
  const user = await requireUser('agent');
  const db = (await getStore().read());
  const now = Date.now();
  const num = (id: string) => db.reservations.find((r) => r.id === id)?.number ?? '—';
  const ok = db.payments.filter((p) => p.status === 'succeeded');
  const gross = ok.filter((p) => p.kind === 'payment').reduce((s, p) => s + p.amountCents, 0);
  const refunded = ok.filter((p) => p.kind === 'refund').reduce((s, p) => s + p.amountCents, 0);
  const held = db.deposits.filter((d) => depositView(d, now) === 'authorized').reduce((s, d) => s + d.amountCents, 0);
  const captured = db.deposits.filter((d) => d.status === 'captured').reduce((s, d) => s + d.capturedCents, 0);
  const alerts = db.alerts.filter((a) => !a.resolvedAt);
  const toReconcile = [...ok.filter((p) => !p.reconciled), ...db.deposits.filter((d) => !d.reconciled)];
  const payments = [...db.payments].sort((a, b) => b.createdAt - a.createdAt).slice(0, 100);
  const deposits = [...db.deposits].sort((a, b) => b.createdAt - a.createdAt).slice(0, 100);
  const provider = paymentProviderName();

  return (
    <>
      <PageHeader title="Paiements et cautions" subtitle={`Paiement en ligne : ${provider === 'stripe' ? 'Stripe' : 'simulation (démonstration)'}`}>
        <ActionForm action={syncAction} className="flex items-center gap-3">
          <SubmitButton className="btn btn-outline btn-sm">Synchroniser avec le prestataire</SubmitButton>
        </ActionForm>
      </PageHeader>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Stat label="Encaissé (brut)" value={euro(gross)} />
        <Stat label="Remboursé" value={euro(refunded)} />
        <Stat label="Cautions bloquées" value={euro(held)} />
        <Stat label="Cautions encaissées" value={euro(captured)} />
      </div>
      <p className="mt-2 text-xs text-muted">Les cautions ne sont jamais comptées dans les encaissements de location.</p>

      <div className="mt-5 grid gap-4 sm:mt-6 sm:gap-6 lg:grid-cols-2">
        <Panel title="Alertes à traiter">
          {alerts.length ? (
            <ul className="divide-y divide-line text-sm">
              {alerts.map((a) => (
                <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <Link href={`/admin/reservations/${a.reservationId}`} className="font-medium underline">
                    {a.message}
                  </Link>
                  {roleAtLeast(user.role, 'responsable') && (
                    <ActionForm action={resolveAlertAction} className="">
                      <input type="hidden" name="alertId" value={a.id} />
                      <SubmitButton className="btn btn-outline btn-sm">Traitée</SubmitButton>
                    </ActionForm>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <Empty>Aucune alerte.</Empty>
          )}
        </Panel>
        <Panel title="Écritures TPE à rapprocher">
          {toReconcile.length ? (
            <ul className="divide-y divide-line text-sm">
              {toReconcile.map((r) => (
                <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <span>
                    <strong>{euro(r.amountCents)}</strong> · {'capturedCents' in r ? 'Caution' : 'Paiement'} · ticket {r.tpeRef}
                    <Link href={`/admin/reservations/${r.reservationId}`} className="block text-xs text-muted underline">
                      {num(r.reservationId)} · {fmtShortDateTime(r.createdAt)}
                    </Link>
                  </span>
                  <ActionForm action={reconcileAction} className="">
                    <input type="hidden" name="recordId" value={r.id} />
                    <SubmitButton className="btn btn-outline btn-sm">Rapprocher</SubmitButton>
                  </ActionForm>
                </li>
              ))}
            </ul>
          ) : (
            <Empty>Tout est rapproché.</Empty>
          )}
        </Panel>

        <Panel title="Transactions" className="lg:col-span-2">
          {payments.length ? (
            <div className="overflow-x-auto">
              <table className="table-admin">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Réservation</th>
                    <th>Type</th>
                    <th>Moyen</th>
                    <th>Montant</th>
                    <th>État</th>
                    <th>Référence</th>
                  </tr>
                </thead>
                <tbody>
                  {payments.map((p) => (
                    <RowLink key={p.id} href={`/admin/reservations/${p.reservationId}`}>
                      <td className="whitespace-nowrap">{fmtShortDateTime(p.createdAt)}</td>
                      <td>
                        <Link href={`/admin/reservations/${p.reservationId}`} className="underline">
                          {num(p.reservationId)}
                        </Link>
                      </td>
                      <td>{p.kind === 'refund' ? 'Remboursement' : 'Paiement'}</td>
                      <td>{METHOD_LABEL[p.method]}</td>
                      <td className="font-semibold whitespace-nowrap">
                        {p.kind === 'refund' ? '− ' : ''}
                        {euro(p.amountCents)}
                      </td>
                      <td>
                        <Badge tone={p.status === 'succeeded' ? 'success' : p.status === 'pending' ? 'warning' : 'neutral'}>{PAYMENT_STATUS_LABEL[p.status]}</Badge>
                      </td>
                      <td className="max-w-48 truncate font-mono text-xs text-muted">{p.tpeRef ?? p.providerPaymentIntentId ?? p.providerSessionId ?? '—'}</td>
                    </RowLink>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty>Aucune transaction.</Empty>
          )}
        </Panel>

        <Panel title="Cautions" className="lg:col-span-2">
          {deposits.length ? (
            <div className="overflow-x-auto">
              <table className="table-admin">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Réservation</th>
                    <th>Moyen</th>
                    <th>Montant</th>
                    <th>Encaissé</th>
                    <th>État</th>
                    <th>Validité</th>
                  </tr>
                </thead>
                <tbody>
                  {deposits.map((d) => {
                    const view = depositView(d, now);
                    return (
                      <RowLink key={d.id} href={`/admin/reservations/${d.reservationId}`}>
                        <td className="whitespace-nowrap">{fmtShortDateTime(d.createdAt)}</td>
                        <td>
                          <Link href={`/admin/reservations/${d.reservationId}`} className="underline">
                            {num(d.reservationId)}
                          </Link>
                        </td>
                        <td>{METHOD_LABEL[d.method]}</td>
                        <td className="font-semibold">{euro(d.amountCents)}</td>
                        <td>{d.capturedCents ? euro(d.capturedCents) : '—'}</td>
                        <td>
                          <Badge tone={DEPOSIT_TONE[view]}>{DEPOSIT_LABEL[view]}</Badge>
                        </td>
                        <td className="text-xs whitespace-nowrap text-muted">{d.expiresAt ? fmtShortDateTime(d.expiresAt) : '—'}</td>
                      </RowLink>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty>Aucune caution.</Empty>
          )}
        </Panel>
      </div>
    </>
  );
}
