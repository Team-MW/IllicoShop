import fs from 'node:fs/promises';
import path from 'node:path';
import { getConfig } from './config';

// Stockage PRIVÉ des pièces du dossier client (identité, permis…).
// Supabase : bucket privé, accessible uniquement avec la clé secrète du serveur.
// Sans Supabase : dossier local `documents/` à côté de la base.
// Les fichiers ne sont jamais servis directement : seule une route réservée à l'agence les renvoie.

const BUCKET = 'illicoshop-documents';
let bucketReady = false;

const SAFE_PATH = /^[\w-]+\/[\w-]+\.(pdf|jpg|png|webp)$/;

function assertPath(p: string) {
  if (!SAFE_PATH.test(p)) throw new Error('Chemin de document invalide.');
}

/** Détecte le vrai type du fichier d'après ses premiers octets. null = format non accepté. */
export function sniffMime(b: Uint8Array): 'application/pdf' | 'image/jpeg' | 'image/png' | 'image/webp' | null {
  const at = (i: number, ...bytes: number[]) => bytes.every((x, k) => b[i + k] === x);
  if (at(0, 0x25, 0x50, 0x44, 0x46)) return 'application/pdf'; // %PDF
  if (at(0, 0xff, 0xd8, 0xff)) return 'image/jpeg';
  if (at(0, 0x89, 0x50, 0x4e, 0x47)) return 'image/png';
  if (at(0, 0x52, 0x49, 0x46, 0x46) && at(8, 0x57, 0x45, 0x42, 0x50)) return 'image/webp';
  return null;
}

function supabase() {
  const cfg = getConfig();
  if (!cfg.supabaseUrl) return null;
  const headers = { apikey: cfg.supabaseSecretKey!, Authorization: `Bearer ${cfg.supabaseSecretKey}` };
  return { base: `${cfg.supabaseUrl}/storage/v1`, headers };
}

async function ensureBucket(sb: NonNullable<ReturnType<typeof supabase>>) {
  if (bucketReady) return;
  const r = await fetch(`${sb.base}/bucket`, { method: 'POST', headers: { ...sb.headers, 'Content-Type': 'application/json' }, body: JSON.stringify({ id: BUCKET, name: BUCKET, public: false }) });
  if (!r.ok && !(await r.text()).includes('Duplicate')) throw new Error(`Supabase : création du bucket de documents refusée (HTTP ${r.status}).`);
  bucketReady = true;
}

const localPath = (p: string) => path.join(getConfig().dataDir, 'documents', p);

export async function putFile(p: string, bytes: Uint8Array, mime: string): Promise<void> {
  assertPath(p);
  const sb = supabase();
  if (!sb) {
    await fs.mkdir(path.dirname(localPath(p)), { recursive: true });
    await fs.writeFile(localPath(p), bytes);
    return;
  }
  await ensureBucket(sb);
  const r = await fetch(`${sb.base}/object/${BUCKET}/${p}`, { method: 'POST', headers: { ...sb.headers, 'Content-Type': mime, 'x-upsert': 'false' }, body: Buffer.from(bytes) });
  if (!r.ok) throw new Error(`Supabase : dépôt du document refusé (HTTP ${r.status}).`);
}

export async function getFile(p: string): Promise<Uint8Array | null> {
  assertPath(p);
  const sb = supabase();
  if (!sb) return fs.readFile(localPath(p)).catch(() => null);
  const r = await fetch(`${sb.base}/object/${BUCKET}/${p}`, { headers: sb.headers, cache: 'no-store' });
  return r.ok ? new Uint8Array(await r.arrayBuffer()) : null;
}

export async function deleteFile(p: string): Promise<void> {
  assertPath(p);
  const sb = supabase();
  if (!sb) return void (await fs.rm(localPath(p), { force: true }));
  await fetch(`${sb.base}/object/${BUCKET}`, { method: 'DELETE', headers: { ...sb.headers, 'Content-Type': 'application/json' }, body: JSON.stringify({ prefixes: [p] }) });
}
