import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'illico-dossier-'));
process.env.APP_MODE = 'demo';
delete process.env.SUPABASE_URL;
delete process.env.CLERK_SECRET_KEY; // tests hermétiques : connexion locale, sans service externe
delete process.env.STRIPE_SECRET_KEY;

import { getStore, PostgresStore } from '../src/lib/db';
import { getFile, sniffMime } from '../src/lib/files';
import * as svc from '../src/lib/services';
import { DAY } from '../src/lib/time';

// Les tests ne dépendent pas de la grille tarifaire : le véhicule de référence est fixé à 80 € par jour.
before(async () => {
  await getStore().tx((d) => void (d.vehicles.find((v) => v.id === 'U01')!.pricePerDayCents = 8000));
});

const PDF = new TextEncoder().encode('%PDF-1.4\n% faux contenu de test\n');
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46]);

async function book() {
  const startUtc = Date.now() + 5 * DAY;
  return svc.createReservation({
    vehicleId: 'U01',
    startUtc,
    endUtc: startUtc + DAY,
    optionIds: [],
    customer: { name: 'Camille Martin', email: 'camille@example.org', phone: '06 00 00 00 00', licenseNumber: '12AB34567' },
    idempotencyKey: null,
    source: 'agence', // réservation au comptoir : confirmée d'emblée, le dossier est modifiable
    actor: 'agent@test',
  });
}

test('pièces du dossier : type réel vérifié, stockage privé, suppression', async () => {
  assert.equal(sniffMime(PDF), 'application/pdf');
  assert.equal(sniffMime(JPEG), 'image/jpeg');
  assert.equal(sniffMime(new TextEncoder().encode('<script>alert(1)</script>')), null);

  const res = await book();
  // Un fichier renommé en .pdf mais qui n'en est pas un est refusé.
  await assert.rejects(svc.addDocument(res.id, { kind: 'identite', name: 'piece.pdf', bytes: new TextEncoder().encode('MZ exécutable') }, 'agent@test'), /Format refusé/);
  await assert.rejects(svc.addDocument(res.id, { kind: 'identite', name: 'gros.pdf', bytes: new Uint8Array(svc.MAX_DOCUMENT_BYTES + 1) }, 'agent@test'), /volumineux/);
  await svc.addDocument(res.id, { kind: 'identite', name: '../../etc/passwd<x>.pdf', bytes: PDF }, 'agent@test');
  await svc.addDocument(res.id, { kind: 'permis', name: 'permis.jpg', bytes: JPEG }, 'agent@test');

  let docs = (await getStore().read()).reservations.find((r) => r.id === res.id)!.documents!;
  assert.equal(docs.length, 2);
  assert.match(docs[0].path, /^res_[a-f0-9]+\/doc_[a-f0-9]+\.pdf$/); // chemin généré, jamais le nom fourni
  assert.ok(!docs[0].name.includes('/') && !docs[0].name.includes('<'));
  assert.deepEqual(Buffer.from((await getFile(docs[0].path))!), Buffer.from(PDF));
  await assert.rejects(getFile('../db.json'), /invalide/); // pas de sortie du dossier

  const removed = { ...docs[0] };
  await svc.removeDocument(res.id, removed.id, 'resp@test');
  assert.equal(await getFile(removed.path), null);
  docs = (await getStore().read()).reservations.find((r) => r.id === res.id)!.documents!;
  assert.equal(docs.length, 1);
  const actions = (await getStore().read()).audit.map((a) => a.action);
  assert.ok(actions.includes('document.depot') && actions.includes('document.suppression'));
});

test('fiche client complétée par l’agence et signature du contrat', async () => {
  const res = (await getStore().read()).reservations[0];
  await svc.updateCustomer(res.id, { ...res.customer, address: '1 rue de l’Exemple, 31000 Toulouse', birthDate: '1990-05-17', idNumber: 'X1234', licenseDate: '2010-09-01' }, 'agent@test');
  await assert.rejects(svc.updateCustomer(res.id, { ...res.customer, birthDate: '17/05/1990' }, 'agent@test'), /Date invalide/);
  await assert.rejects(svc.updateCustomer(res.id, { ...res.customer, email: 'pas-un-email' }, 'agent@test'), /e-mail/);
  await svc.setContractSigned(res.id, true, 'agent@test');
  const after = (await getStore().read()).reservations.find((r) => r.id === res.id)!;
  assert.equal(after.customer.address, '1 rue de l’Exemple, 31000 Toulouse');
  assert.equal(after.contract?.signedBy, 'agent@test');
});

test('contrat rempli à l’écran : champs, cases et signatures enregistrés, signé quand les deux parties ont signé', async () => {
  const res = (await getStore().read()).reservations[0];
  await svc.setContractSigned(res.id, false, 'agent@test');
  const read = async () => (await getStore().read()).reservations.find((r) => r.id === res.id)!.contract!;
  // Une seule signature : enregistré, mais pas encore signé. Les clés invalides et les champs vides sont ignorés.
  const one = await svc.saveContractFields(res.id, { immat: ' AB-123-CD ', cb_dep_eq_cles: '1', vide: '  ', 'clé invalide!': 'x', sig_loueur: 'M10.0 20.0 L30.5 40.0 ' }, 'agent@test');
  assert.equal(one.signed, false);
  assert.deepEqual(Object.keys((await read()).fields!).sort(), ['cb_dep_eq_cles', 'immat', 'sig_loueur']);
  assert.equal((await read()).fields!.immat, 'AB-123-CD');
  // Une signature qui n'est pas un simple tracé est refusée (pas de balise ni de script dans le contrat).
  await assert.rejects(svc.saveContractFields(res.id, { sig_locataire: 'M0 0 L1 1"/><script>' }, 'agent@test'), /Signature illisible/);
  // Un onglet resté ouvert sur une ancienne version ne peut pas écraser la plus récente.
  await assert.rejects(svc.saveContractFields(res.id, { immat: 'ZZ-999-ZZ' }, 'agent@test', { rev: 1 }), /modifié depuis/);
  // Les deux signatures : le contrat est marqué signé. Une case affichée mais décochée disparaît ; un champ non affiché est conservé.
  const rev = (await read()).filledAt;
  const both = await svc.saveContractFields(res.id, { sig_locataire: 'M3 3 L4 4 ', dep_obs: 'x'.repeat(1500) }, 'agent@test', { present: ['cb_dep_eq_cles'], rev });
  assert.equal(both.signed, true);
  let c = await read();
  assert.equal(c.signedBy, 'agent@test');
  assert.equal(c.filledBy, 'agent@test');
  assert.equal(c.fields!.cb_dep_eq_cles, undefined);
  assert.equal(c.fields!.immat, 'AB-123-CD');
  assert.equal(c.fields!.sig_loueur, 'M10.0 20.0 L30.5 40.0');
  assert.equal(c.fields!.dep_obs.length, 1000);
  // Contrat signé : il est figé, sauf l'état des lieux de retour et le décompte.
  await svc.saveContractFields(res.id, { immat: 'ZZ-999-ZZ', sig_locataire: '', caution: '1', ret_km: '45300', dc_total: '12' }, 'agent@test');
  c = await read();
  assert.deepEqual([c.fields!.immat, c.fields!.caution, c.fields!.ret_km, c.fields!.dc_total, !!c.fields!.sig_locataire, !!c.signedAt], ['AB-123-CD', undefined, '45300', '12', true, true]);
  // Signature annulée : les deux signatures sont effacées, le prochain enregistrement ne re-signe donc pas tout seul.
  await svc.setContractSigned(res.id, false, 'agent@test');
  const again = await svc.saveContractFields(res.id, { immat: 'ZZ-999-ZZ' }, 'agent@test');
  c = await read();
  assert.deepEqual([again.signed, c.fields!.sig_loueur, c.fields!.sig_locataire, c.fields!.immat, c.fields!.ret_km], [false, undefined, undefined, 'ZZ-999-ZZ', '45300']);
});

test('garde-fous : pas plus de 3 demandes en attente par adresse e-mail', async () => {
  const startUtc = Date.now() + 200 * DAY;
  const ask = (i: number, email: string, vehicleId = 'U01') =>
    svc.createReservation({ vehicleId, startUtc: startUtc + i * 3 * DAY, endUtc: startUtc + i * 3 * DAY + DAY, optionIds: [], customer: { name: 'Robot Spam', email, phone: '06 00 00 00 00', licenseNumber: 'X12345' }, idempotencyKey: null, source: 'web', actor: 'client' });
  await ask(1, 'spam@example.org'); await ask(2, 'spam@example.org'); await ask(3, 'spam@example.org');
  await assert.rejects(ask(4, 'spam@example.org'), /plusieurs demandes en attente/);
  await assert.rejects(ask(4, 'SPAM@example.org'), /plusieurs demandes en attente/); // la casse ne contourne pas la limite
  await assert.doesNotReject(ask(4, 'autre-client@example.org')); // un autre client n'est pas gêné
  // Une fois une demande traitée par l'agence, le client peut en refaire une.
  const first = (await getStore().read()).reservations.find((r) => r.customer.email === 'spam@example.org')!;
  await svc.setReservationStatus(first.id, 'annulee', 'agent@test');
  await assert.doesNotReject(ask(5, 'spam@example.org'));
  await svc.setVehiclePublished('U02', true, 'resp@test');
  // L'agence, elle, n'est jamais limitée.
  await assert.doesNotReject(svc.createReservation({ vehicleId: 'U02', startUtc, endUtc: startUtc + DAY, optionIds: [], customer: { name: 'Comptoir', email: 'spam@example.org', phone: '06 00 00 00 00', licenseNumber: '' }, idempotencyKey: null, source: 'agence', actor: 'agent@test' }));
});

test('saisie manuelle par l’agence : tarif négocié, véhicule hors site, fiche complète, encaissement immédiat', async () => {
  const startUtc = Date.now() + 400 * DAY;
  // Le camion avec hayon n'est pas publié sur le site (pas de photo), mais l'agence peut le louer.
  await svc.setVehiclePublished('U02', false, 'resp@test');
  const base = { startUtc, endUtc: startUtc + 2 * DAY, optionIds: [], idempotencyKey: null, actor: 'agent@test' };
  const customer = { name: 'Client Comptoir', email: 'comptoir@example.org', phone: '05 00 00 00 00', licenseNumber: '', address: '1 rue du Test, 31000 Toulouse', birthDate: '1985-03-02', idNumber: 'CNI123' };
  await assert.rejects(svc.createReservation({ ...base, vehicleId: 'U02', customer, source: 'web' }), /pas réservable/); // le site, lui, ne le propose pas
  const res = await svc.createReservation({ ...base, vehicleId: 'U02', customer, source: 'agence', pricePerDayOverrideCents: 10000, depositOverrideCents: 70000, internalNote: 'Client habitué' });
  assert.deepEqual([res.status, res.quote.pricePerDayCents, res.quote.totalCents, res.depositCents, res.internalNote], ['confirmee', 10000, 20000, 70000, 'Client habitué']);
  assert.deepEqual([res.customer.address, res.customer.birthDate, res.customer.idNumber, res.holdUntil], ['1 rue du Test, 31000 Toulouse', '1985-03-02', 'CNI123', null]);
  // Un tarif négocié ou une note envoyés depuis le site sont ignorés.
  const web = await svc.createReservation({ ...base, startUtc: startUtc + 10 * DAY, endUtc: startUtc + 11 * DAY, vehicleId: 'U01', customer: { ...customer, email: 'malin@example.org', licenseNumber: 'P12345' }, source: 'web', actor: 'client', pricePerDayOverrideCents: 100, internalNote: 'x' });
  assert.deepEqual([web.quote.pricePerDayCents, web.internalNote, web.customer.address], [8000, null, undefined]);
  // Véhicule non confirmé (simple proposition) : refusé même pour l'agence.
  await assert.rejects(svc.createReservation({ ...base, vehicleId: 'R01', customer, source: 'agence', pricePerDayOverrideCents: 5000 }), /pas réservable/);
  await assert.rejects(svc.createReservation({ ...base, startUtc: startUtc + 20 * DAY, endUtc: startUtc + 21 * DAY, vehicleId: 'U02', customer, source: 'agence', pricePerDayOverrideCents: -5 }), /invalide/);

  // Encaissement en espèces puis par chèque, sans dépasser le reste dû.
  await svc.recordManualPayment(res.id, { amountCents: 5000, means: 'especes', note: 'reçu n° 12' }, 'agent@test');
  await assert.rejects(svc.recordManualPayment(res.id, { amountCents: 99999, means: 'cheque', note: '' }, 'agent@test'), /reste dû/);
  await svc.recordManualPayment(res.id, { amountCents: 15000, means: 'cheque', note: '' }, 'agent@test');
  const db = await getStore().read();
  const pays = db.payments.filter((p) => p.reservationId === res.id);
  assert.deepEqual(pays.map((p) => [p.method, p.amountCents, p.note]), [['manuel', 5000, 'Espèces · reçu n° 12'], ['manuel', 15000, 'Chèque']]);
  assert.ok(db.audit.some((a) => a.action === 'paiement.manuel'));
  await svc.setVehiclePublished('U02', true, 'resp@test');
});

// Faux serveur PostgREST : mêmes règles que Supabase pour la table illico_state
// (filtres id/version, 409 sur doublon de clé, 404 si la table n'existe pas).
function fakePostgrest(tableExists = true) {
  const rows = new Map<string, { id: string; version: number; data: unknown }>();
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url!, 'http://x');
    const send = (status: number, body: unknown = '') => res.writeHead(status, { 'Content-Type': 'application/json' }).end(typeof body === 'string' ? body : JSON.stringify(body));
    if (!tableExists) return send(404, { code: 'PGRST205' });
    let raw = '';
    for await (const chunk of req) raw += chunk;
    const id = url.searchParams.get('id')?.replace('eq.', '');
    const version = url.searchParams.get('version')?.replace('eq.', '');
    const match = [...rows.values()].filter((r) => (!id || r.id === id) && (!version || r.version === Number(version)));
    if (req.method === 'GET') return send(200, match.map((r) => (url.searchParams.get('select') === 'version' ? { version: r.version } : { version: r.version, data: r.data })));
    if (req.method === 'POST') {
      const body = JSON.parse(raw);
      if (rows.has(body.id)) return send(409, { code: '23505' });
      rows.set(body.id, body);
      return send(201);
    }
    if (req.method === 'PATCH') {
      const body = JSON.parse(raw);
      for (const r of match) Object.assign(r, { version: body.version, data: body.data });
      return send(200, match.map((r) => ({ version: r.version })));
    }
    send(405);
  });
  return new Promise<{ url: string; close: () => void }>((resolve) => server.listen(0, () => resolve({ url: `http://localhost:${(server.address() as { port: number }).port}`, close: () => server.close() })));
}

test('mode table SQL : initialisation, reprise des données, aucune écriture perdue', async () => {
  const api = await fakePostgrest();
  try {
    const existing = structuredClone(await getStore().read());
    existing.counters.repris = 7;
    const first = new PostgresStore(api.url, 'clé', 'db', async () => existing);
    assert.equal((await first.read()).counters.repris, 7); // données existantes reprises au premier démarrage
    const instances = [first, new PostgresStore(api.url, 'clé', 'db'), new PostgresStore(api.url, 'clé', 'db')];
    await Promise.all(instances.flatMap((s) => [1, 2, 3, 4].map(() => s.tx((db) => void (db.counters.repris += 1)))));
    assert.equal((await new PostgresStore(api.url, 'clé', 'db').read()).counters.repris, 19);
    // Une erreur dans la transaction n'écrit rien.
    await assert.rejects(first.tx((db) => { db.counters.repris = 0; throw new Error('annulé'); }), /annulé/);
    assert.equal((await new PostgresStore(api.url, 'clé', 'db').read()).counters.repris, 19);
  } finally {
    api.close();
  }
  const missing = await fakePostgrest(false);
  try {
    await assert.rejects(new PostgresStore(missing.url, 'clé', 'db').read(), /001_etat_application\.sql/);
  } finally {
    missing.close();
  }
});
