import { getUser, roleAtLeast } from '@/lib/auth';
import { getStore } from '@/lib/db';
import { getFile } from '@/lib/files';
import { audit } from '@/lib/services';

export const dynamic = 'force-dynamic';

/**
 * Consultation d'une pièce du dossier. Réservée à l'agence (session + rôle vérifiés ici,
 * côté serveur) : le fichier n'a aucune adresse publique. Chaque consultation est tracée.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ resId: string; docId: string }> }) {
  const user = await getUser();
  if (!user || !roleAtLeast(user.role, 'agent')) return new Response('Accès refusé.', { status: 403 });
  const { resId, docId } = await params;
  const res = (await getStore().read()).reservations.find((r) => r.id === resId);
  const doc = res?.documents?.find((d) => d.id === docId);
  if (!res || !doc) return new Response('Document introuvable.', { status: 404 });
  const bytes = await getFile(doc.path);
  if (!bytes) return new Response('Fichier introuvable.', { status: 404 });
  await getStore().tx((db) => audit(db, user.email, 'document.consultation', res.number, doc.name));
  return new Response(Buffer.from(bytes), {
    headers: {
      'Content-Type': doc.mime,
      'Content-Disposition': `inline; filename="${doc.id}.${doc.path.split('.').pop()}"`,
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; object-src 'self'; frame-ancestors 'none'",
    },
  });
}
