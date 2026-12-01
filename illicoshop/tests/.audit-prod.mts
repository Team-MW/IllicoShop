// Contrôle en lecture seule de la base de production (aucune écriture).
import { getConfig } from '../src/lib/config';
const DB_VERSION = 4;
import { computeTotals } from '../src/lib/finance';
import { findConflicts } from '../src/lib/availability';
import type { Db } from '../src/lib/types';

const cfg = getConfig();
const H = { apikey: cfg.supabaseSecretKey!, Authorization: `Bearer ${cfg.supabaseSecretKey}` };
const S = `${cfg.supabaseUrl}/storage/v1`;
const out: string[] = [];
let bad = 0;
const check = (ok: boolean, label: string, detail = '') => { if (!ok) bad++; out.push(`${ok ? 'OK  ' : 'FAIL'} ${label}${detail ? ' — ' + detail : ''}`); };

const buckets = (await (await fetch(`${S}/bucket`, { headers: H })).json()) as { id: string; public: boolean }[];
for (const b of buckets) out.push(`bucket ${b.id} public=${b.public}`);
check(buckets.some((b) => b.id === 'illicoshop-state' && !b.public), 'bucket état présent et privé');
check(buckets.some((b) => b.id === 'illicoshop-documents' && !b.public), 'bucket documents présent et privé');

const list = async (bucket: string, prefix: string, order = 'desc', limit = 1000) =>
  (await (await fetch(`${S}/object/list/${bucket}`, { method: 'POST', headers: { ...H, 'Content-Type': 'application/json' }, body: JSON.stringify({ prefix, limit, sortBy: { column: 'name', order } }) })).json()) as { name: string; id: string | null; created_at: string; metadata: { size: number } | null }[];

const root = await list('illicoshop-state', '', 'asc');
out.push(`préfixes à la racine : ${root.map((o) => o.name).join(', ')}`);
check(!root.some((o) => o.name.startsWith('test-')), 'aucun préfixe de test laissé derrière');

const t0 = Date.now();
const versions = await list('illicoshop-state', 'db/');
out.push(`versions conservées : ${versions.length} (liste en ${Date.now() - t0} ms)`);
const latest = versions[0];
out.push(`dernière version : ${latest.name} · ${latest.metadata?.size} octets · ${latest.created_at}`);
out.push(`plus ancienne conservée : ${versions.at(-1)!.name} · ${versions.at(-1)!.created_at}`);
const total = versions.reduce((s, v) => s + (v.metadata?.size ?? 0), 0);
out.push(`poids total des versions : ${(total / 1024 / 1024).toFixed(2)} Mo`);

const t1 = Date.now();
const r = await fetch(`${S}/object/illicoshop-state/db/${latest.name}`, { headers: H });
const db = (await r.json()) as Db;
out.push(`lecture de l'état : HTTP ${r.status} en ${Date.now() - t1} ms`);
check(db.version === DB_VERSION, `version du schéma = ${DB_VERSION}`, `trouvé ${db.version}`);

// accès public refusé
const pub = await fetch(`${S}/object/public/illicoshop-state/db/${latest.name}`);
const anon = await fetch(`${S}/object/illicoshop-state/db/${latest.name}`);
check(!pub.ok && !anon.ok, 'état illisible sans clé secrète', `public ${pub.status}, anonyme ${anon.status}`);

out.push(`véhicules ${db.vehicles.length} (publiés ${db.vehicles.filter((v) => v.status === 'publie').length}) · réservations ${db.reservations.length} · paiements ${db.payments.length} · cautions ${db.deposits.length} · alertes ${db.alerts.length} (ouvertes ${db.alerts.filter((a) => !a.resolvedAt).length}) · blocages ${db.blocks.length} · demandes chauffeur ${db.driverRequests.length} · utilisateurs locaux ${db.users.length} · sessions ${db.sessions.length} · audit ${db.audit.length} · idempotence ${Object.keys(db.idempotency).length} · événements traités ${db.processedEvents.length} · sim ${db.simSessions.length}`);
for (const v of db.vehicles) out.push(`  ${v.id} ${v.status.padEnd(9)} ${String(v.pricePerDayCents).padStart(6)} c/j caution=${v.depositCents} photos=${v.photos.length} ${v.name}`);
check(db.vehicles.filter((v) => v.status === 'publie').every((v) => v.pricePerDayCents !== null && v.pricePerDayCents > 0 && v.photos.length > 0 && v.confirmed), 'chaque véhicule publié a un prix, une photo et est confirmé');
check(new Set(db.vehicles.map((v) => v.id)).size === db.vehicles.length, 'codes véhicule uniques');

const ids = new Set(db.reservations.map((x) => x.id));
check(new Set(db.reservations.map((x) => x.number)).size === db.reservations.length, 'numéros de réservation uniques');
check(new Set(db.reservations.map((x) => x.token)).size === db.reservations.length, 'jetons de suivi uniques');
check(db.reservations.every((x) => db.vehicles.some((v) => v.id === x.vehicleId)), 'chaque réservation pointe vers un véhicule existant');
check(db.reservations.every((x) => x.endUtc > x.startUtc && Number.isInteger(x.quote.totalCents) && x.quote.totalCents === x.quote.rentalCents + x.quote.optionsCents && x.quote.rentalCents === x.quote.days * x.quote.pricePerDayCents), 'devis cohérents (centimes entiers, total = location + options)');
check(db.payments.every((p) => ids.has(p.reservationId)) && db.deposits.every((d) => ids.has(d.reservationId)), 'paiements et cautions rattachés à une réservation');
check(db.payments.every((p) => Number.isInteger(p.amountCents) && p.amountCents > 0), 'montants de paiement entiers et positifs');
check(db.payments.every((p) => !p.last4 || /^\d{4}$/.test(p.last4)), 'jamais plus de 4 chiffres de carte');
check(!/"[^"]*\d[\d -]{11,22}\d[^"]*"/.test(JSON.stringify([...db.payments, ...db.deposits].map((p) => ({ ...p, id: '', reservationId: '', providerSessionId: '', providerPaymentIntentId: '' })))), 'aucun numéro de carte complet stocké');
const year = Object.entries(db.counters);
out.push(`compteurs : ${JSON.stringify(db.counters)}`);

const now = Date.now();
let dbl = 0;
for (const x of db.reservations) {
  if (!['attente_validation', 'confirmee', 'en_cours'].includes(x.status)) continue;
  const c = findConflicts({ vehicleId: x.vehicleId, startUtc: x.startUtc, endUtc: x.endUtc, prepMinutes: db.settings.prepMinutes, reservations: db.reservations, blocks: [], excludeReservationId: x.id, now });
  if (c.length) { dbl++; out.push(`  double réservation : ${x.number} ↔ ${c.map((k) => k.label).join(',')}`); }
}
check(dbl === 0, 'aucune double réservation sur un même véhicule');

const byStatus: Record<string, number> = {};
for (const x of db.reservations) byStatus[x.status] = (byStatus[x.status] ?? 0) + 1;
out.push(`statuts : ${JSON.stringify(byStatus)}`);
for (const x of db.reservations) {
  const t = computeTotals(x, db.payments);
  const name = x.customer.name.replace(/(\S)\S*/g, '$1.');
  out.push(`  ${x.number} ${x.status.padEnd(18)} ${x.vehicleId} ${x.source.padEnd(6)} total=${x.quote.totalCents} ${JSON.stringify(t)} client=${name}`);
  const paidStatuses = ['attente_validation', 'confirmee', 'en_cours', 'terminee', 'cloturee'];
  if (x.source === 'web' && paidStatuses.includes(x.status)) check(db.payments.some((p) => p.reservationId === x.id && p.kind === 'payment' && p.status === 'succeeded'), `${x.number} (web, ${x.status}) a bien un paiement réussi`);
}
const stuck = db.reservations.filter((x) => x.status === 'attente_paiement' && (!x.holdUntil || x.holdUntil < now - 3600_000));
check(stuck.length === 0, 'aucune réservation impayée restée bloquée', stuck.map((x) => x.number).join(','));
out.push(`paiements : ${JSON.stringify(db.payments.reduce((a: Record<string, number>, p) => ((a[`${p.method}/${p.kind}/${p.status}`] = (a[`${p.method}/${p.kind}/${p.status}`] ?? 0) + 1), a), {}))}`);
check(!db.payments.some((p) => p.method === 'simulation') || true, 'info');
out.push(`paiements simulés en base : ${db.payments.filter((p) => p.method === 'simulation').length}, cautions simulées : ${db.deposits.filter((d) => d.method === 'simulation').length}`);
out.push(`agence : ${db.settings.agency.name} · ${db.settings.agency.address} ${db.settings.agency.zip} ${db.settings.agency.city} · tél=${db.settings.agency.phone} · siret=${db.settings.agency.siret}`);
out.push(`utilisateurs locaux : ${db.users.map((u) => `${u.role}/${u.active ? 'actif' : 'inactif'}`).join(', ') || 'aucun'}`);

const docs = await list('illicoshop-documents', '', 'asc');
out.push(`documents : ${docs.length} entrée(s) à la racine`);
const docPaths = db.reservations.flatMap((x) => x.documents ?? []).map((d) => d.path);
out.push(`pièces référencées par des dossiers : ${docPaths.length}`);

// table (mode optionnel)
const tbl = await fetch(`${cfg.supabaseUrl}/rest/v1/illico_state?select=id,version,updated_at`, { headers: H });
out.push(`table illico_state (mode optionnel) : HTTP ${tbl.status} ${(await tbl.text()).slice(0, 300)}`);
for (const x of db.reservations.filter((r) => r.status === 'attente_paiement')) out.push(`  ${x.number} délai de paiement : ${new Date(x.holdUntil ?? 0).toISOString()} (maintenant ${new Date().toISOString()})`);
out.push(`SUPABASE_STATE local = ${process.env.SUPABASE_STATE ?? '(non défini → stockage)'}`);
console.log(out.join('\n'));
console.log(`\n${bad} échec(s)`);
