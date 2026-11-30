import type { Metadata } from 'next';
import { Field, PageHeader, Panel } from '@/components/admin';
import { ActionForm, SubmitButton } from '@/components/forms';
import { clerkRoleAction, createUserAction, updateUserAction } from '../../actions';
import { clerkEnabled } from '@/lib/config';
import { fmtShortDateTime } from '@/lib/time';
import { requireUser } from '@/lib/auth';
import { getStore } from '@/lib/db';
import { ROLE_LABEL } from '@/lib/format';
import { ROLES } from '@/lib/types';

export const metadata: Metadata = { title: 'Utilisateurs' };

const RoleSelect = ({ id, value }: { id: string; value?: string }) => (
  <select id={id} name="role" defaultValue={value ?? 'agent'} className="input">
    {ROLES.map((r) => (
      <option key={r} value={r}>
        {ROLE_LABEL[r]}
      </option>
    ))}
  </select>
);

export default async function UsersPage() {
  const me = await requireUser('admin');
  if (clerkEnabled()) {
    const { listClerkUsers } = await import('@/lib/clerk-users');
    const rows = await listClerkUsers();
    return (
      <>
        <PageHeader title="Utilisateurs" subtitle="Les comptes sont créés et sécurisés par Clerk. Ici, vous décidez qui a accès à l’espace agence, et avec quel rôle." />
        <Panel>
          <p className="mb-5 rounded-xl bg-paper px-4 py-3 text-sm text-muted">
            Pour ajouter quelqu’un : créez ou invitez son compte depuis le tableau de bord Clerk, puis attribuez-lui un rôle ci-dessous. Un compte sans rôle n’a accès à rien. Rôles : chauffeur &lt; agent &lt; responsable &lt; administrateur.
          </p>
          <div className="space-y-4">
            {rows.map((u) => (
              <ActionForm key={u.id} action={clerkRoleAction} className="grid items-end gap-3 border-b border-line pb-4 last:border-0 sm:grid-cols-[2fr_1fr_auto]">
                <input type="hidden" name="userId" value={u.id} />
                <div className="text-sm">
                  <p className="font-bold">
                    {u.name} {u.id === me.id && <span className="font-normal text-muted">(vous)</span>}
                  </p>
                  <p className="text-muted">
                    {u.email} · {u.lastSignInAt ? `dernière connexion le ${fmtShortDateTime(u.lastSignInAt)}` : 'jamais connecté'}
                  </p>
                </div>
                <div>
                  <label className="label" htmlFor={`role-${u.id}`}>
                    Rôle
                  </label>
                  <select id={`role-${u.id}`} name="role" defaultValue={u.role ?? ''} className="input">
                    <option value="">Aucun accès</option>
                    {ROLES.map((r) => (
                      <option key={r} value={r}>
                        {ROLE_LABEL[r]}
                      </option>
                    ))}
                  </select>
                </div>
                <SubmitButton className="btn btn-outline btn-sm mb-1">Enregistrer</SubmitButton>
              </ActionForm>
            ))}
          </div>
        </Panel>
      </>
    );
  }
  const users = (await getStore().read()).users;
  return (
    <>
      <PageHeader title="Utilisateurs" subtitle="Rôles : chauffeur < agent < responsable < administrateur. Un compte désactivé est déconnecté immédiatement." />
      <Panel>
        <div className="space-y-4">
          {users.map((u) => (
            <ActionForm key={u.id} action={updateUserAction} className="grid items-end gap-3 border-b border-line pb-4 last:border-0 sm:grid-cols-[2fr_1fr_auto_auto]">
              <input type="hidden" name="userId" value={u.id} />
              <div className="text-sm">
                <p className="font-bold">
                  {u.name} {u.id === me.id && <span className="font-normal text-muted">(vous)</span>}
                </p>
                <p className="text-muted">{u.email}</p>
              </div>
              <div>
                <label className="label" htmlFor={`role-${u.id}`}>
                  Rôle
                </label>
                <RoleSelect id={`role-${u.id}`} value={u.role} />
              </div>
              <label className="flex items-center gap-2 pb-2.5 text-sm">
                <input type="checkbox" name="active" defaultChecked={u.active} className="size-4 accent-ink" /> Actif
              </label>
              <SubmitButton className="btn btn-outline btn-sm mb-1">Enregistrer</SubmitButton>
            </ActionForm>
          ))}
        </div>
      </Panel>
      <Panel title="Créer un utilisateur" className="mt-6">
        <ActionForm action={createUserAction} className="grid gap-4 sm:grid-cols-2" resetOnSuccess>
          <Field label="Nom" name="name" required />
          <Field label="E-mail" name="email" type="email" required autoComplete="off" />
          <div>
            <label className="label" htmlFor="role-new">
              Rôle
            </label>
            <RoleSelect id="role-new" />
          </div>
          <Field label="Mot de passe provisoire" name="password" type="password" required minLength={12} autoComplete="new-password" hint="12 caractères minimum. L’utilisateur pourra le changer." />
          <div className="sm:col-span-2">
            <SubmitButton className="btn btn-dark">Créer</SubmitButton>
          </div>
        </ActionForm>
      </Panel>
    </>
  );
}
