// Test d'intégration contre un vrai projet Supabase (réseau requis) :
//   npm run test:supabase
// Il travaille dans un préfixe isolé et le supprime à la fin : la vraie base n'est pas touchée.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';

const PREFIX = `test-${Date.now()}`;
process.env.SUPABASE_STATE_PREFIX = PREFIX;
process.env.APP_MODE = 'demo';
delete process.env.STRIPE_SECRET_KEY;
delete process.env.CLERK_SECRET_KEY; // ce test porte sur le stockage, avec la connexion locale

import { getConfig } from '../src/lib/config';
import { getStore, storageKind, SupabaseStore } from '../src/lib/db';
import * as svc from '../src/lib/services';
import { computeTotals } from '../src/lib/finance';
import { DAY } from '../src/lib/time';
import { AppError } from '../src/lib/types';

const cfg = getConfig();
const newInstance = () => new SupabaseStore(cfg.supabaseUrl!, cfg.supabaseSecretKey!, PREFIX);

test('configuration : Supabase est bien le stockage actif', () => {
  assert.ok(cfg.supabaseUrl && cfg.supabaseSecretKey, 'SUPABASE_URL et SUPABASE_SECRET_KEY doivent être définies');
  assert.equal(storageKind(), 'supabase (stockage)');
  assert.equal(cfg.ephemeralStorage, false);
});

test('première lecture : base de départ créée avec le compte administrateur', async () => {
  const db = await getStore().read();
  assert.equal(db.vehicles.length, 10);
  assert.equal(db.users.length, 1);
  assert.equal(db.settings.agency.city, 'Colomiers');
});

test('plusieurs serveurs écrivent en même temps : aucune écriture perdue', async () => {
  const instances = [newInstance(), newInstance(), newInstance(), newInstance()];
  await Promise.all(instances.flatMap((s) => [1, 2, 3].map(() => s.tx((db) => void (db.counters.probe = (db.counters.probe ?? 0) + 1)))));
  // Une instance toute neuve (sans cache) relit la valeur depuis Supabase.
  assert.equal((await newInstance().read()).counters.probe, 12);
});

test('6 clients réservent le même créneau au même instant : un seul l’obtient', async () => {
  const startUtc = Date.now() + 10 * DAY;
  const attempt = (i: number) =>
    svc.createReservation({
      vehicleId: 'U01',
      startUtc,
      endUtc: startUtc + DAY,
      optionIds: [],
      customer: { name: `Client ${"ABCDEF"[i]}`, email: `client${i}@example.org`, phone: '06 00 00 00 00', licenseNumber: '12AB34567' },
      idempotencyKey: null,
      source: 'web',
      actor: 'client',
    });
  const results = await Promise.allSettled([0, 1, 2, 3, 4, 5].map(attempt));
  const ok = results.filter((r) => r.status === 'fulfilled');
  const ko = results.filter((r) => r.status === 'rejected') as PromiseRejectedResult[];
  assert.equal(ok.length, 1);
  assert.ok(ko.every((r) => r.reason instanceof AppError && r.reason.status === 409), 'les autres reçoivent « plus disponible »');
  const db = await newInstance().read();
  assert.equal(db.reservations.filter((r) => r.startUtc === startUtc).length, 1);
  assert.equal(new Set(db.reservations.map((r) => r.number)).size, db.reservations.length); // numéros uniques
});

test('paiement simulé : persistant et relu depuis une autre instance', async () => {
  const res = (await getStore().read()).reservations[0];
  const url = await svc.startOnlinePayment(res.token);
  await svc.completeSimulation(url.split('/').pop()!, 'success');
  const db = await newInstance().read();
  assert.equal(computeTotals(db.reservations.find((r) => r.id === res.id)!, db.payments).dueCents, 0);
  assert.ok(db.audit.some((a) => a.action === 'paiement.recu'));
});

after(async () => {
  // Nettoyage : suppression de tous les fichiers du préfixe de test.
  const H = { apikey: cfg.supabaseSecretKey!, Authorization: `Bearer ${cfg.supabaseSecretKey}`, 'Content-Type': 'application/json' };
  const list = (await (await fetch(`${cfg.supabaseUrl}/storage/v1/object/list/illicoshop-state`, { method: 'POST', headers: H, body: JSON.stringify({ prefix: `${PREFIX}/`, limit: 1000 }) })).json()) as { name: string }[];
  if (list.length) await fetch(`${cfg.supabaseUrl}/storage/v1/object/illicoshop-state`, { method: 'DELETE', headers: H, body: JSON.stringify({ prefixes: list.map((o) => `${PREFIX}/${o.name}`) }) });
});
