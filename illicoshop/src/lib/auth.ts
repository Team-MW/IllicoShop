import { createHash, randomBytes } from 'node:crypto';
import { cache } from 'react';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { clerkEnabled, getConfig } from './config';
import { getStore } from './db';
import { verifyPassword } from './password';
import { audit } from './services';
import { AppError, ROLES, type Role, type User } from './types';

// Deux modes : Clerk (si ses clés sont définies) ou connexion locale ci-dessous.
// Dans les deux cas, le rôle est vérifié côté serveur à chaque page et à chaque action.
//
// Sessions locales : cookie HttpOnly + SameSite=Strict, seul le hachage du jeton est stocké.
// Les modifications passent par des Server Actions (POST uniquement, contrôle
// d'origine intégré à Next.js) : c'est l'équivalent du jeton CSRF de l'ancienne API.

const COOKIE = 'illico_session';
const SESSION_MS = 12 * 3_600_000;
const sha = (s: string) => createHash('sha256').update(s).digest('hex');

export const roleAtLeast = (role: Role, min: Role) => ROLES.indexOf(role) >= ROLES.indexOf(min);

// Limite les essais de connexion : 5 échecs par e-mail sur 15 minutes.
const attempts = new Map<string, { count: number; resetAt: number }>();

export async function login(email: string, password: string): Promise<void> {
  if (clerkEnabled()) throw new AppError('La connexion se fait avec Clerk.', 400);
  const key = email.trim().toLowerCase();
  const now = Date.now();
  const a = attempts.get(key);
  if (a && a.resetAt > now && a.count >= 5) throw new AppError('Trop de tentatives. Réessayez dans quelques minutes.', 429);
  const user = (await getStore().read()).users.find((u) => u.email === key);
  // Même coût et même message que l'utilisateur existe ou non.
  const ok = user ? verifyPassword(password, user.passwordHash, user.salt) : (verifyPassword(password, '00', 'x'), false);
  if (!user || !ok || !user.active) {
    attempts.set(key, { count: a && a.resetAt > now ? a.count + 1 : 1, resetAt: a && a.resetAt > now ? a.resetAt : now + 15 * 60_000 });
    throw new AppError('E-mail ou mot de passe incorrect.', 401);
  }
  attempts.delete(key);
  const token = randomBytes(32).toString('hex');
  await getStore().tx((db) => {
    db.sessions = db.sessions.filter((s) => s.expiresAt > now);
    db.sessions.push({ idHash: sha(token), userId: user.id, expiresAt: now + SESSION_MS });
    audit(db, user.email, 'connexion', user.email);
  });
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: 'strict',
    secure: process.env.NODE_ENV === 'production' && !process.env.PUBLIC_URL?.startsWith('http://'),
    path: '/',
    maxAge: SESSION_MS / 1000,
  });
}

export async function logout(): Promise<void> {
  if (clerkEnabled()) return; // la déconnexion est gérée par Clerk
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await getStore().tx((db) => void (db.sessions = db.sessions.filter((s) => s.idHash !== sha(token))));
  jar.delete(COOKIE);
}

export const currentSessionHash = async () => {
  const token = (await cookies()).get(COOKIE)?.value;
  return token ? sha(token) : null;
};

async function localUser(): Promise<User | null> {
  const hash = await currentSessionHash();
  if (!hash) return null;
  const find = (d: Awaited<ReturnType<ReturnType<typeof getStore>['read']>>) => d.sessions.find((s) => s.idHash === hash && s.expiresAt > Date.now());
  let db = await getStore().read();
  let session = find(db);
  if (!session) {
    // La session vient peut-être d'être créée par une autre instance du serveur : on relit à la source.
    db = await getStore().read({ fresh: true });
    session = find(db);
  }
  if (!session) return null;
  const user = db.users.find((u) => u.id === session.userId);
  return user && user.active ? user : null;
}

export interface AuthState {
  user: User | null;
  /** Connecté chez Clerk, mais aucun rôle ne lui a encore été attribué : aucun accès. */
  pendingEmail: string | null;
}

/**
 * Profil Clerk gardé 30 secondes en mémoire : sans cela, chaque page de l'espace agence attendrait
 * une réponse de l'API Clerk. Un changement de rôle est donc pris en compte en 30 secondes au plus
 * (immédiatement sur le serveur qui l'a effectué, voir `forgetClerkUser`).
 * Si l'API Clerk ne répond pas (coupure réseau, limite de requêtes), le dernier profil connu reste utilisé
 * jusqu'à 30 minutes : la session elle-même a déjà été vérifiée localement, seul le profil est relu.
 */
const CLERK_TTL_MS = 30_000;
const CLERK_STALE_MS = 30 * 60_000;

/** Lecture du profil Clerk avec un nouvel essai en cas d'erreur passagère. */
async function fetchClerkUser(currentUser: () => Promise<Awaited<ReturnType<typeof import('@clerk/nextjs/server').currentUser>>>) {
  try {
    return await currentUser();
  } catch (first) {
    console.error('[auth] lecture du profil Clerk impossible, nouvel essai', first);
    await new Promise((r) => setTimeout(r, 600));
    return currentUser();
  }
}
const clerkCache = new Map<string, { at: number; state: AuthState }>();

export function forgetClerkUser(userId?: string): void {
  if (userId) clerkCache.delete(userId);
  else clerkCache.clear();
}

async function clerkState(): Promise<AuthState> {
  const { auth, clerkClient, currentUser } = await import('@clerk/nextjs/server');
  const { userId } = await auth(); // vérification locale de la session (signature du jeton), sans appel réseau
  if (!userId) return { user: null, pendingEmail: null };
  const hit = clerkCache.get(userId);
  if (hit && Date.now() - hit.at < CLERK_TTL_MS) return hit.state;
  const remember = (state: AuthState) => {
    if (clerkCache.size > 500) clerkCache.clear();
    clerkCache.set(userId, { at: Date.now(), state });
    return state;
  };
  let cu: Awaited<ReturnType<typeof currentUser>>;
  try {
    cu = await fetchClerkUser(currentUser);
  } catch (e) {
    if (hit && Date.now() - hit.at < CLERK_STALE_MS) return hit.state;
    console.error('[auth] profil Clerk indisponible', e);
    throw new AppError('Le service de connexion ne répond pas pour le moment. Réessayez dans quelques secondes.', 503);
  }
  if (!cu || cu.banned) return { user: null, pendingEmail: null };
  const primary = cu.primaryEmailAddress;
  const email = (primary?.emailAddress ?? '').toLowerCase();
  // Le rôle est rangé dans les métadonnées « publiques » de Clerk : lisibles, mais modifiables uniquement côté serveur.
  let role = ROLES.find((r) => r === cu.publicMetadata?.role) ?? null;
  const bootstrap = getConfig().adminEmail?.toLowerCase();
  if (role !== 'admin' && bootstrap && email === bootstrap && primary?.verification?.status === 'verified') {
    // Premier administrateur : l'adresse ADMIN_EMAIL, une fois vérifiée par Clerk, reçoit le rôle administrateur.
    await (await clerkClient()).users.updateUserMetadata(userId, { publicMetadata: { ...cu.publicMetadata, role: 'admin' } });
    await getStore().tx((db) => audit(db, email, 'utilisateur.role', email, 'admin (premier administrateur, ADMIN_EMAIL)'));
    role = 'admin';
  }
  // Un compte sans rôle n'est pas mis en cache : dès qu'un administrateur lui donne accès, c'est immédiat.
  if (!role || !email) return { user: null, pendingEmail: email || 'compte sans e-mail' };
  const name = [cu.firstName, cu.lastName].filter(Boolean).join(' ') || email;
  return remember({ user: { id: userId, email, name, role, passwordHash: '', salt: '', active: true, createdAt: cu.createdAt }, pendingEmail: null });
}

export const getAuthState = cache(async (): Promise<AuthState> => {
  if (clerkEnabled()) return clerkState();
  return { user: await localUser(), pendingEmail: null };
});

export const getUser = async (): Promise<User | null> => (await getAuthState()).user;

/** Pour les pages : redirige vers la connexion, ou vers l'accueil admin si le rôle est insuffisant. */
export async function requireUser(min: Role = 'agent'): Promise<User> {
  const { user, pendingEmail } = await getAuthState();
  if (!user) redirect(pendingEmail ? '/admin/acces-refuse' : '/admin/connexion');
  if (!roleAtLeast(user.role, min)) redirect('/admin/acces-refuse');
  return user;
}

/** Pour les actions : la permission est revérifiée côté serveur à chaque appel. */
export async function requireUserForAction(min: Role): Promise<User> {
  const user = await getUser();
  if (!user) throw new AppError('Session expirée. Reconnectez-vous.', 401);
  if (!roleAtLeast(user.role, min)) throw new AppError('Vous n’avez pas les droits nécessaires pour cette action.', 403);
  return user;
}
