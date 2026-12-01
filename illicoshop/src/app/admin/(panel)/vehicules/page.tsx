import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { RowLink } from '@/components/RowLink';
import { SearchBox } from '@/components/SearchBox';
import { vehicleMatches } from '@/lib/search';
import { Badge } from '@/components/Badge';
import { Details, PageHeader, Panel } from '@/components/admin';
import { ActionForm, SubmitButton } from '@/components/forms';
import { VehicleFields } from '@/components/VehicleFields';
import { Field } from '@/components/admin';
import { createVehicleAction } from '../../actions';
import { requireUser, roleAtLeast } from '@/lib/auth';
import { getStore } from '@/lib/db';
import { CATEGORY_LABEL, euroOr } from '@/lib/format';

export const metadata: Metadata = { title: 'Véhicules' };

export default async function VehiclesPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const q = ((await searchParams).q ?? '').trim().slice(0, 80);
  const user = await requireUser('agent');
  const all = (await getStore().read()).vehicles;
  const vehicles = all.filter((v) => vehicleMatches(v, q, { internal: true }));
  return (
    <>
      <PageHeader title="Véhicules" subtitle="Seuls les véhicules publiés sont visibles et réservables sur le site." />
      <Panel>
        <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
          <Suspense fallback={<div className="h-12 flex-1 rounded-xl border border-line bg-white" />}>
            <SearchBox placeholder="Modèle, code, immatriculation, hayon, permis…" label="Rechercher un véhicule" className="min-w-0 flex-1 sm:max-w-md" />
          </Suspense>
          <p className="text-sm text-muted" aria-live="polite">
            {vehicles.length} sur {all.length} véhicule{all.length > 1 ? 's' : ''}
          </p>
        </div>
        {vehicles.length === 0 && <p className="rounded-xl bg-paper px-4 py-6 text-center text-sm text-muted">Aucun véhicule ne correspond à « {q} ».</p>}
        <div className={vehicles.length ? 'overflow-x-auto' : 'hidden'}>
          <table className="table-admin">
            <thead>
              <tr>
                <th>Code</th>
                <th>Véhicule</th>
                <th>Catégorie</th>
                <th>Prix / jour</th>
                <th>Caution</th>
                <th>État</th>
              </tr>
            </thead>
            <tbody>
              {vehicles.map((v) => (
                <RowLink key={v.id} href={`/admin/vehicules/${v.id}`}>
                  <td className="font-mono font-semibold">{v.id}</td>
                  <td>
                    <Link href={`/admin/vehicules/${v.id}`} className="font-semibold underline">
                      {v.name}
                    </Link>
                    {!v.confirmed && <span className="block text-xs text-muted">Proposé, non confirmé</span>}
                  </td>
                  <td>{CATEGORY_LABEL[v.category]}</td>
                  <td>{euroOr(v.pricePerDayCents, 'à définir')}</td>
                  <td>{euroOr(v.depositCents)}</td>
                  <td>{v.status === 'publie' ? <Badge tone="success">Publié</Badge> : <Badge>Brouillon</Badge>}</td>
                </RowLink>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
      {roleAtLeast(user.role, 'responsable') && (
        <div className="mt-6">
          <Details summary="Ajouter un véhicule (créé en brouillon)">
            <ActionForm action={createVehicleAction} className="grid gap-4 sm:grid-cols-3">
              <Field label="Code interne" name="id" required placeholder="ex. U08" hint="Lettres + chiffres, unique." />
              <VehicleFields />
              <div className="sm:col-span-3">
                <SubmitButton className="btn btn-primary">Créer le brouillon</SubmitButton>
              </div>
            </ActionForm>
          </Details>
        </div>
      )}
    </>
  );
}
