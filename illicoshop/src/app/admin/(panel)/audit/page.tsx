import type { Metadata } from 'next';
import { Empty, PageHeader, Panel } from '@/components/admin';
import { requireUser } from '@/lib/auth';
import { getStore } from '@/lib/db';
import { fmtShortDateTime } from '@/lib/time';

export const metadata: Metadata = { title: 'Journal d’audit' };

export default async function AuditPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireUser('responsable');
  const q = ((await searchParams).q ?? '').trim().toLowerCase();
  const entries = getStore()
    .read()
    .audit.filter((e) => !q || [e.userEmail, e.action, e.target, e.detail].some((f) => f.toLowerCase().includes(q)))
    .slice(-300)
    .reverse();
  return (
    <>
      <PageHeader title="Journal d’audit" subtitle="Chaque action sensible est enregistrée avec son auteur, sa date et son détail. 300 dernières entrées." />
      <Panel>
        <form method="get" className="mb-5 flex gap-3">
          <input name="q" defaultValue={q} className="input max-w-sm" placeholder="Filtrer : utilisateur, action, réservation…" aria-label="Filtrer le journal" />
          <button className="btn btn-dark">Filtrer</button>
        </form>
        {entries.length ? (
          <div className="overflow-x-auto">
            <table className="table-admin">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Auteur</th>
                  <th>Action</th>
                  <th>Cible</th>
                  <th>Détail</th>
                </tr>
              </thead>
              <tbody>
                {entries.map((e) => (
                  <tr key={e.id}>
                    <td className="whitespace-nowrap text-muted">{fmtShortDateTime(e.at)}</td>
                    <td>{e.userEmail}</td>
                    <td className="font-mono text-xs">{e.action}</td>
                    <td className="font-semibold">{e.target}</td>
                    <td className="text-muted">{e.detail}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty>Aucune entrée.</Empty>
        )}
      </Panel>
    </>
  );
}
