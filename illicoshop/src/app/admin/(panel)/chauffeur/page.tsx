import type { Metadata } from 'next';
import { Badge } from '@/components/Badge';
import { Empty, PageHeader, Panel } from '@/components/admin';
import { ActionForm, SubmitButton } from '@/components/forms';
import { driverRequestStatusAction } from '../../actions';
import { requireUser } from '@/lib/auth';
import { getStore } from '@/lib/db';
import { fmtDate, fmtShortDateTime } from '@/lib/time';

export const metadata: Metadata = { title: 'Demandes chauffeur' };

export default async function DriverRequestsPage() {
  await requireUser('agent');
  const requests = [...(await getStore().read()).driverRequests].sort((a, b) => b.createdAt - a.createdAt);
  return (
    <>
      <PageHeader title="Demandes « avec chauffeur »" subtitle="Reçues depuis le site. Aucun prix n’est calculé automatiquement : à traiter par l’agence." />
      {requests.length ? (
        <div className="grid gap-4">
          {requests.map((r) => (
            <Panel key={r.id}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="text-sm">
                  <p className="text-base font-bold">{r.name}</p>
                  <p className="text-muted">
                    {r.phone} · {r.email} · reçue le {fmtShortDateTime(r.createdAt)}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <Badge tone={r.status === 'nouvelle' ? 'warning' : 'neutral'}>{r.status === 'nouvelle' ? 'Nouvelle' : 'Traitée'}</Badge>
                  <ActionForm action={driverRequestStatusAction} className="">
                    <input type="hidden" name="requestId" value={r.id} />
                    <input type="hidden" name="status" value={r.status === 'nouvelle' ? 'traitee' : 'nouvelle'} />
                    <SubmitButton className="btn btn-outline btn-sm">{r.status === 'nouvelle' ? 'Marquer traitée' : 'Rouvrir'}</SubmitButton>
                  </ActionForm>
                </div>
              </div>
              <dl className="mt-4 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-3">
                <div>
                  <dt className="text-xs text-muted">Date souhaitée</dt>
                  <dd>{r.dateUtc ? fmtDate(r.dateUtc) : '—'}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">Départ</dt>
                  <dd>{r.from || '—'}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">Arrivée</dt>
                  <dd>{r.to || '—'}</dd>
                </div>
              </dl>
              <p className="mt-3 rounded-xl bg-paper px-4 py-3 text-sm whitespace-pre-line">{r.need}</p>
            </Panel>
          ))}
        </div>
      ) : (
        <Empty>Aucune demande pour le moment.</Empty>
      )}
    </>
  );
}
