import { clerkClient } from '@clerk/nextjs/server';
import { forgetClerkUser } from './auth';
import { getStore } from './db';
import { audit } from './services';
import { AppError, ROLES, type Role, type User } from './types';

export interface ClerkUserRow {
  id: string;
  email: string;
  name: string;
  role: Role | null;
  lastSignInAt: number | null;
}

/** Comptes Clerk de l'application, avec le rôle IllicoShop rangé dans leurs métadonnées. */
export async function listClerkUsers(): Promise<ClerkUserRow[]> {
  const { data } = await (await clerkClient()).users.getUserList({ limit: 200, orderBy: '-created_at' });
  return data.map((u) => ({
    id: u.id,
    email: (u.primaryEmailAddress?.emailAddress ?? '').toLowerCase(),
    name: [u.firstName, u.lastName].filter(Boolean).join(' ') || '—',
    role: ROLES.find((r) => r === u.publicMetadata?.role) ?? null,
    lastSignInAt: u.lastSignInAt,
  }));
}

/** Attribue ou retire un rôle. Réservé aux administrateurs (vérifié par l'appelant). */
export async function setClerkRole(targetId: string, role: Role | null, actor: User): Promise<void> {
  if (role !== null && !ROLES.includes(role)) throw new AppError('Rôle invalide.');
  const users = await listClerkUsers();
  const target = users.find((u) => u.id === targetId);
  if (!target) throw new AppError('Utilisateur introuvable.', 404);
  if (target.id === actor.id && role !== 'admin') throw new AppError('Vous ne pouvez pas retirer vos propres droits.');
  if (target.role === 'admin' && role !== 'admin' && users.filter((u) => u.role === 'admin').length <= 1) throw new AppError('Il doit rester au moins un administrateur.');
  const client = await clerkClient();
  const current = await client.users.getUser(targetId);
  await client.users.updateUserMetadata(targetId, { publicMetadata: { ...current.publicMetadata, role } });
  forgetClerkUser(targetId); // le changement s'applique tout de suite sur ce serveur
  await getStore().tx((db) => audit(db, actor.email, 'utilisateur.role', target.email, role ?? 'aucun accès'));
}
