import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Badge } from '@/components/Badge';
import { Empty, Field, PageHeader, Panel } from '@/components/admin';
import { ActionForm, SubmitButton } from '@/components/forms';
import { Photo } from '@/components/Photo';
import { VehicleFields } from '@/components/VehicleFields';
import * as A from '../../../actions';
import { requireUser, roleAtLeast } from '@/lib/auth';
import { getStore } from '@/lib/db';
import { publishBlockers } from '@/lib/services';

export const metadata: Metadata = { title: 'Véhicule' };

export default async function VehicleEditPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser('agent');
  const { id } = await params;
  const v = (await getStore().read()).vehicles.find((x) => x.id === id);
  if (!v) notFound();
  const canEdit = roleAtLeast(user.role, 'responsable');
  const missing = publishBlockers(v);
  const published = v.status === 'publie';

  return (
    <>
      <PageHeader title={`${v.id} · ${v.name}`} subtitle={<Link href="/admin/vehicules" className="underline">← Tous les véhicules</Link>}>
        {published ? <Badge tone="success">Publié</Badge> : <Badge>Brouillon</Badge>}
        {published && (
          <Link href={`/vehicule/${v.id}`} className="btn btn-outline btn-sm" target="_blank">
            Voir sur le site
          </Link>
        )}
      </PageHeader>

      <div className="grid gap-6">
        {canEdit && (
          <Panel title="Publication">
            {!published && missing.length > 0 && (
              <p className="mb-3 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-950">
                Publication impossible pour l’instant : {missing.join(', ')}.
              </p>
            )}
            <ActionForm action={A.publishVehicleAction} className="space-y-3">
              <input type="hidden" name="id" value={v.id} />
              <input type="hidden" name="publish" value={published ? '0' : '1'} />
              <SubmitButton className={published ? 'btn btn-outline' : 'btn btn-primary'} confirm={published ? 'Retirer ce véhicule du site ? Les réservations existantes sont conservées.' : undefined}>
                {published ? 'Dépublier' : 'Publier sur le site'}
              </SubmitButton>
            </ActionForm>
          </Panel>
        )}

        <Panel title="Caractéristiques et tarifs">
          <ActionForm action={A.updateVehicleAction} className="grid gap-4 sm:grid-cols-3">
            <input type="hidden" name="id" value={v.id} />
            <fieldset disabled={!canEdit} className="contents">
              <VehicleFields v={v} />
            </fieldset>
            {canEdit && (
              <div className="sm:col-span-3">
                <SubmitButton className="btn btn-dark">Enregistrer</SubmitButton>
                <p className="mt-2 text-xs text-muted">Un changement de tarif ne modifie pas les réservations déjà enregistrées (prix figés).</p>
              </div>
            )}
          </ActionForm>
        </Panel>

        <Panel title="Photos">
          {v.photos.length ? (
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {v.photos.map((p, i) => (
                <li key={`${p.url}-${i}`} className="overflow-hidden rounded-xl border border-line">
                  <div className="relative aspect-[16/10] bg-ink">
                    <Photo src={p.url} alt={`Photo ${i + 1}`} sizes="320px" />
                  </div>
                  <div className="space-y-2 p-3 text-xs">
                    <p>
                      {i === 0 && <strong>Photo principale · </strong>}
                      {p.credit} ({p.license})
                    </p>
                    {canEdit && (
                      <div className="flex flex-wrap gap-1.5">
                        {(
                          [
                            ['up', '↑ Monter', i > 0],
                            ['down', '↓ Descendre', i < v.photos.length - 1],
                            ['delete', 'Supprimer', true],
                          ] as const
                        )
                          .filter(([, , show]) => show)
                          .map(([op, label]) => (
                            <ActionForm key={op} action={A.photoOpAction} className="">
                              <input type="hidden" name="id" value={v.id} />
                              <input type="hidden" name="index" value={i} />
                              <input type="hidden" name="op" value={op} />
                              <SubmitButton className={`btn btn-sm ${op === 'delete' ? 'btn-danger' : 'btn-outline'}`} confirm={op === 'delete' ? 'Supprimer cette photo ?' : undefined}>
                                {label}
                              </SubmitButton>
                            </ActionForm>
                          ))}
                      </div>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <Empty>Aucune photo : le site affiche une illustration « photo à venir ».</Empty>
          )}
          {canEdit && (
            <ActionForm action={A.addPhotoAction} className="mt-5 grid gap-3 border-t border-line pt-5 sm:grid-cols-2" resetOnSuccess>
              <input type="hidden" name="id" value={v.id} />
              <Field label="Adresse de l’image" name="url" required className="sm:col-span-2" placeholder="https://upload.wikimedia.org/…jpg" hint="Uniquement une image libre de droits hébergée sur upload.wikimedia.org." />
              <Field label="Auteur (crédit)" name="credit" required />
              <Field label="Licence" name="license" required placeholder="ex. CC BY-SA 4.0" />
              <Field label="Page source (Wikimedia Commons)" name="sourceUrl" className="sm:col-span-2" placeholder="https://commons.wikimedia.org/wiki/File:…" />
              <div className="sm:col-span-2">
                <SubmitButton className="btn btn-dark btn-sm">Ajouter la photo</SubmitButton>
              </div>
            </ActionForm>
          )}
        </Panel>
      </div>
    </>
  );
}
