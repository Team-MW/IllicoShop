import type { Metadata } from 'next';
import Link from 'next/link';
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

export default async function VehiclesPage() {
  const user = await requireUser('agent');
  const vehicles = (await getStore().read()).vehicles;
  return (
    <>
      <PageHeader title="Véhicules" subtitle="Seuls les véhicules publiés sont visibles et réservables sur le site." />
      <Panel>
        <div className="overflow-x-auto">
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
                <tr key={v.id}>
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
                </tr>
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
