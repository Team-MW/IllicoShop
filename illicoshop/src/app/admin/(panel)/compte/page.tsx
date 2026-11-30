import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { clerkEnabled } from '@/lib/config';
import { Field, PageHeader, Panel } from '@/components/admin';
import { ActionForm, SubmitButton } from '@/components/forms';
import { changePasswordAction } from '../../actions';

export const metadata: Metadata = { title: 'Mon mot de passe' };

export default function AccountPage() {
  if (clerkEnabled()) redirect('/admin'); // mot de passe et sécurité du compte gérés par Clerk
  return (
    <>
      <PageHeader title="Mon mot de passe" subtitle="Vos autres sessions seront déconnectées." />
      <Panel className="max-w-md">
        <ActionForm action={changePasswordAction} className="space-y-4" resetOnSuccess>
          <Field label="Mot de passe actuel" name="current" type="password" required autoComplete="current-password" />
          <Field label="Nouveau mot de passe" name="next" type="password" required minLength={12} autoComplete="new-password" hint="12 caractères minimum." />
          <Field label="Confirmation" name="confirm" type="password" required minLength={12} autoComplete="new-password" />
          <SubmitButton className="btn btn-dark">Modifier</SubmitButton>
        </ActionForm>
      </Panel>
    </>
  );
}
