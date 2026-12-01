import fs from 'node:fs';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { DEMO_ADMIN, clerkEnabled, customAdmin, getConfig } from './config';
import { hashPassword } from './password';
import { DEFAULT_PRICES, PREVIOUS_DEFAULT_PRICES, defaultSettings, seedOptions, seedVehicles } from './seed';
import type { Db } from './types';

const DB_VERSION = 5;

export const newId = (prefix: string) => `${prefix}_${randomBytes(8).toString('hex')}`;

function emptyDb(now: number): Db {
  return {
    version: DB_VERSION,
    settings: defaultSettings(),
    vehicles: seedVehicles(now),
    options: seedOptions(),
    reservations: [],
    payments: [],
    deposits: [],
    alerts: [],
    blocks: [],
    driverRequests: [],
    users: [],
    sessions: [],
    audit: [],
    counters: {},
    idempotency: {},
    processedEvents: [],
    simSessions: [],
  };
}

/**
 * Version 2 : le vrai parc de l'agence remplace les « utilitaires proposés » génériques.
 * Une proposition déjà modifiée, publiée ou utilisée par une réservation n'est pas touchée,
 * et un véhicule existant n'est jamais écrasé.
 */
function addRealFleet(db: Db, fresh: Db): void {
  const used = new Set([...db.reservations.map((r) => r.vehicleId), ...db.blocks.map((b) => b.vehicleId)]);
  db.vehicles = db.vehicles.filter((v) => !(/^Utilitaire proposé n° \d+$/.test(v.name) && !v.confirmed && v.status === 'brouillon' && !used.has(v.id)));
  for (const v of fresh.vehicles) {
    const existing = db.vehicles.find((x) => x.id === v.id);
    if (!existing) db.vehicles.push(v);
    else if (existing.name === v.name) {
      // Même véhicule : on complète uniquement les caractéristiques encore vides, sans rien écraser.
      if (existing.seats === null) existing.seats = v.seats;
      if (existing.fuel === null) existing.fuel = v.fuel;
      if (existing.volumeM3 === null) existing.volumeM3 = v.volumeM3;
    }
  }
  const order = fresh.vehicles.map((v) => v.id);
  const rank = (id: string) => (order.includes(id) ? order.indexOf(id) : order.length);
  db.vehicles.sort((a, b) => rank(a.id) - rank(b.id));
}

/**
 * Version 3 : le camion caisse + hayon d'origine, resté sans photo, est retiré du site (repassé en brouillon).
 * Il n'est pas supprimé, et n'est pas touché si une photo a été ajoutée ou si une location est en cours dessus.
 */
function unpublishPhotolessBoxTruck(db: Db): void {
  const v = db.vehicles.find((x) => x.id === 'U02' && x.name === 'Fiat Ducato caisse + hayon');
  const busy = db.reservations.some((r) => r.vehicleId === 'U02' && ['attente_validation', 'confirmee', 'en_cours'].includes(r.status));
  if (v && v.status === 'publie' && v.photos.length === 0 && !busy) v.status = 'brouillon';
}

/**
 * Version 4 : tarifs journaliers de départ pour les véhicules qui n'en avaient pas.
 * Un prix déjà saisi par l'agence n'est jamais modifié.
 */
function applyDefaultPrices(db: Db, fresh: Db): void {
  for (const v of db.vehicles) {
    const model = fresh.vehicles.find((x) => x.id === v.id);
    if (!model || model.name !== v.name) continue; // véhicule renommé ou remplacé par l'agence : on n'y touche pas
    if (v.pricePerDayCents === null && DEFAULT_PRICES[v.id]) v.pricePerDayCents = DEFAULT_PRICES[v.id];
    if (v.note === 'Caractéristiques indicatives du modèle : la version exacte, le tarif et la caution sont à confirmer par l’agence.') v.note = model.note;
  }
}

/**
 * Version 5 : tarifs alignés sur les concurrents, moins 10 €.
 * Seuls les prix restés à l'ancien tarif par défaut sont remplacés : un prix saisi par l'agence est conservé.
 */
function alignPricesOnMarket(db: Db, fresh: Db): void {
  for (const v of db.vehicles) {
    if (fresh.vehicles.find((x) => x.id === v.id)?.name !== v.name) continue; // véhicule renommé ou remplacé par l'agence : on n'y touche pas
    if (v.pricePerDayCents !== null && v.pricePerDayCents === PREVIOUS_DEFAULT_PRICES[v.id] && DEFAULT_PRICES[v.id]) v.pricePerDayCents = DEFAULT_PRICES[v.id];
  }
}

/** Migrations : complète une base plus ancienne sans rien écraser. */
function migrate(db: Db): Db {
  const fresh = emptyDb(Date.now());
  const merged = { ...fresh, ...db } as Db;
  merged.settings = { ...fresh.settings, ...db.settings, agency: { ...fresh.settings.agency, ...db.settings?.agency } };
  if ((db.version ?? 1) < 2) addRealFleet(merged, fresh);
  if ((db.version ?? 1) < 3) unpublishPhotolessBoxTruck(merged);
  if ((db.version ?? 1) < 4) applyDefaultPrices(merged, fresh);
  if ((db.version ?? 1) < 5) alignPricesOnMarket(merged, fresh);
  merged.version = DB_VERSION;
  return merged;
}

export interface Store {
  /**
   * Lecture seule : ne pas modifier l'objet renvoyé.
   * `fresh` force une relecture à la source (à utiliser quand on ne trouve pas ce qu'une autre
   * instance du serveur vient peut-être d'écrire : session, réservation, paiement).
   */
  read(opts?: { fresh?: boolean }): Promise<Db>;
  /**
   * « Vérifier puis écrire » atomique. `fn` est synchrone et ne doit toucher que `db` :
   * elle peut être rejouée si une autre écriture est passée entre-temps.
   */
  tx<T>(fn: (db: Db) => T): Promise<T>;
}

/**
 * Base JSON sur disque (développement, serveur avec disque persistant).
 * Écriture atomique : fichier temporaire puis `rename`. La transaction est synchrone,
 * donc deux requêtes ne peuvent pas s'entrelacer.
 */
export class FileStore implements Store {
  private file: string;
  private data: Db | null = null;
  private mtime = 0;

  constructor(dir: string) {
    fs.mkdirSync(dir, { recursive: true });
    this.file = path.join(dir, 'db.json');
    if (!fs.existsSync(this.file)) this.write(emptyDb(Date.now()));
  }

  private load(): Db {
    const mtime = fs.statSync(this.file).mtimeMs;
    if (!this.data || mtime !== this.mtime) {
      this.data = migrate(JSON.parse(fs.readFileSync(this.file, 'utf8')));
      this.mtime = mtime;
    }
    return this.data;
  }

  private write(db: Db): void {
    const tmp = `${this.file}.${process.pid}.${randomBytes(4).toString('hex')}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(db));
    fs.renameSync(tmp, this.file);
    this.data = db;
    this.mtime = fs.statSync(this.file).mtimeMs;
  }

  async read(): Promise<Db> {
    return this.load();
  }

  async tx<T>(fn: (db: Db) => T): Promise<T> {
    const db = this.load();
    try {
      const result = fn(db);
      this.write(db);
      return result;
    } catch (e) {
      this.data = null; // annule les modifications en mémoire
      throw e;
    }
  }
}

const BUCKET = 'illicoshop-state';
const KEEP_VERSIONS = 30;
const READ_TTL_MS = 300;

/**
 * Base JSON dans Supabase Storage (hébergement serverless, plusieurs instances).
 *
 * Chaque écriture crée un NOUVEAU fichier `v000000000042.json` avec `x-upsert: false` :
 * Supabase refuse la création si le fichier existe déjà. Si deux instances écrivent
 * en même temps la version N+1, une seule gagne ; l'autre relit la base et rejoue sa
 * transaction. C'est un « compare-and-swap » : pas de double réservation possible,
 * même entre serveurs différents. Les anciennes versions servent d'historique court.
 */
export class SupabaseStore implements Store {
  private cache: { version: number; db: Db; at: number } | null = null;
  private inflight: Promise<{ version: number; db: Db }> | null = null;
  private bucketReady = false;

  constructor(
    private url: string,
    private key: string,
    private prefix: string,
  ) {}

  private headers(extra: Record<string, string> = {}) {
    return { apikey: this.key, Authorization: `Bearer ${this.key}`, ...extra };
  }

  private name(version: number) {
    return `${this.prefix}/v${String(version).padStart(12, '0')}.json`;
  }

  private async call(path: string, init: RequestInit): Promise<Response> {
    try {
      return await fetch(`${this.url}/storage/v1${path}`, { ...init, cache: 'no-store' });
    } catch (e) {
      throw new Error(`Base de données injoignable (Supabase) : ${(e as Error).message}`);
    }
  }

  private async ensureBucket(): Promise<void> {
    if (this.bucketReady) return;
    const r = await this.call('/bucket', { method: 'POST', headers: this.headers({ 'Content-Type': 'application/json' }), body: JSON.stringify({ id: BUCKET, name: BUCKET, public: false }) });
    // 200 = créé ; « Duplicate » = existe déjà. Le bucket est privé : seule la clé secrète y accède.
    if (!r.ok && !(await r.text()).includes('Duplicate')) throw new Error(`Supabase : création du bucket refusée (HTTP ${r.status}).`);
    this.bucketReady = true;
  }

  private async latestVersion(): Promise<number> {
    const body = JSON.stringify({ prefix: `${this.prefix}/`, limit: 1, sortBy: { column: 'name', order: 'desc' } });
    await this.ensureBucket();
    const r = await this.call(`/object/list/${BUCKET}`, { method: 'POST', headers: this.headers({ 'Content-Type': 'application/json' }), body });
    if (!r.ok) throw new Error(`Supabase : lecture impossible (HTTP ${r.status}).`);
    const list = (await r.json()) as { name: string }[];
    const m = /^v(\d{12})\.json$/.exec(list[0]?.name ?? '');
    return m ? Number(m[1]) : 0;
  }

  /** Tente de créer la version donnée. false = une autre écriture a pris cette version. */
  private async put(version: number, db: Db): Promise<boolean> {
    const r = await this.call(`/object/${BUCKET}/${this.name(version)}`, {
      method: 'POST',
      headers: this.headers({ 'Content-Type': 'application/json', 'x-upsert': 'false' }),
      body: JSON.stringify(db),
    });
    if (r.ok) return true;
    const text = await r.text();
    if (text.includes('Duplicate') || r.status === 409) return false;
    throw new Error(`Supabase : écriture refusée (HTTP ${r.status} ${text.slice(0, 120)}).`);
  }

  private async fetchLatest(): Promise<{ version: number; db: Db }> {
    for (let attempt = 0; attempt < 5; attempt++) {
      const version = await this.latestVersion();
      if (version === 0) {
        // Première utilisation : on dépose la base de départ (si une autre instance le fait aussi, une seule gagne).
        const db = emptyDb(Date.now());
        ensureAdmin(db);
        if (await this.put(1, db)) return { version: 1, db };
        continue;
      }
      if (this.cache?.version === version) return { version, db: this.cache.db };
      const r = await this.call(`/object/${BUCKET}/${this.name(version)}`, { headers: this.headers() });
      if (r.status === 404 || r.status === 400) continue; // version purgée entre-temps : on relit la liste
      if (!r.ok) throw new Error(`Supabase : lecture impossible (HTTP ${r.status}).`);
      return { version, db: migrate((await r.json()) as Db) };
    }
    throw new Error('Supabase : impossible de lire la base.');
  }

  private async load(fresh: boolean): Promise<{ version: number; db: Db }> {
    if (!fresh && this.cache && Date.now() - this.cache.at < READ_TTL_MS) return this.cache;
    // Les lectures simultanées d'une même requête (layout + page) partagent un seul appel.
    this.inflight ??= this.fetchLatest().finally(() => (this.inflight = null));
    const got = await this.inflight;
    if (!this.cache || got.version >= this.cache.version) this.cache = { ...got, at: Date.now() };
    return got;
  }

  async read(opts?: { fresh?: boolean }): Promise<Db> {
    return (await this.load(!!opts?.fresh)).db;
  }

  /** Dernier état présent dans le stockage, sans rien créer (null s'il n'y en a pas). */
  async peek(): Promise<Db | null> {
    return (await this.latestVersion()) === 0 ? null : structuredClone((await this.load(true)).db);
  }

  async tx<T>(fn: (db: Db) => T): Promise<T> {
    for (let attempt = 0; attempt < 12; attempt++) {
      const { version, db: current } = await this.load(true);
      const draft = structuredClone(current); // une erreur dans fn ne salit pas le cache
      const result = fn(draft);
      if (await this.put(version + 1, draft)) {
        this.cache = { version: version + 1, db: draft, at: Date.now() };
        if ((version + 1) % 10 === 0) await this.prune(version + 1);
        return result;
      }
      this.cache = null; // conflit : une autre instance a écrit, on relit et on rejoue
      await new Promise((r) => setTimeout(r, 20 + Math.random() * 60 * (attempt + 1)));
    }
    throw new Error('Base de données très sollicitée : réessayez dans un instant.');
  }

  private async prune(latest: number): Promise<void> {
    const prefixes: string[] = [];
    for (let v = latest - KEEP_VERSIONS - 10; v < latest - KEEP_VERSIONS; v++) if (v > 0) prefixes.push(this.name(v));
    if (!prefixes.length) return;
    await this.call(`/object/${BUCKET}`, { method: 'DELETE', headers: this.headers({ 'Content-Type': 'application/json' }), body: JSON.stringify({ prefixes }) }).catch(() => undefined);
  }
}

/**
 * Base JSON dans une table Postgres de Supabase (`illico_state`, créée par db/001_etat_application.sql).
 * Activée avec SUPABASE_STATE=table. Même principe de « compare-and-swap » que le stockage :
 * la mise à jour ne passe que si le numéro de version n'a pas changé entre la lecture et l'écriture.
 * Avantage : les données sont consultables en SQL (voir db/003_vues_consultation.sql).
 */
export class PostgresStore implements Store {
  private cache: { version: number; db: Db } | null = null;

  constructor(
    private url: string,
    private key: string,
    private row: string,
    /** Reprise des données existantes (stockage) lors du tout premier démarrage en mode table. */
    private importFrom?: () => Promise<Db | null>,
  ) {}

  private async rest(query: string, init: RequestInit = {}): Promise<Response> {
    let r: Response;
    try {
      r = await fetch(`${this.url}/rest/v1/illico_state${query}`, {
        ...init,
        cache: 'no-store',
        headers: { apikey: this.key, Authorization: `Bearer ${this.key}`, 'Content-Type': 'application/json', ...(init.headers as Record<string, string>) },
      });
    } catch (e) {
      throw new Error(`Base de données injoignable (Supabase) : ${(e as Error).message}`);
    }
    if (r.status === 404) throw new Error('Supabase : la table « illico_state » n’existe pas. Exécutez db/001_etat_application.sql dans l’éditeur SQL, ou retirez SUPABASE_STATE=table.');
    return r;
  }

  private get filter() {
    return `id=eq.${encodeURIComponent(this.row)}`;
  }

  private async load(): Promise<{ version: number; db: Db }> {
    for (let attempt = 0; attempt < 5; attempt++) {
      const head = await this.rest(`?${this.filter}&select=version`);
      if (!head.ok) throw new Error(`Supabase : lecture impossible (HTTP ${head.status}).`);
      const rows = (await head.json()) as { version: number }[];
      if (!rows.length) {
        const db = (await this.importFrom?.()) ?? emptyDb(Date.now());
        ensureAdmin(db);
        const created = await this.rest('', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ id: this.row, version: 1, data: db }) });
        if (created.ok) return (this.cache = { version: 1, db });
        if (created.status !== 409) throw new Error(`Supabase : initialisation refusée (HTTP ${created.status}).`);
        continue; // une autre instance vient de créer la ligne
      }
      const version = Number(rows[0].version);
      if (this.cache?.version === version) return this.cache;
      const full = await this.rest(`?${this.filter}&version=eq.${version}&select=version,data`);
      if (!full.ok) throw new Error(`Supabase : lecture impossible (HTTP ${full.status}).`);
      const got = (await full.json()) as { version: number; data: Db }[];
      if (got.length) return (this.cache = { version, db: migrate(got[0].data) });
    }
    throw new Error('Supabase : impossible de lire la base.');
  }

  async read(): Promise<Db> {
    return (await this.load()).db;
  }

  async tx<T>(fn: (db: Db) => T): Promise<T> {
    for (let attempt = 0; attempt < 12; attempt++) {
      const { version, db: current } = await this.load();
      const draft = structuredClone(current);
      const result = fn(draft);
      const r = await this.rest(`?${this.filter}&version=eq.${version}&select=version`, {
        method: 'PATCH',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify({ version: version + 1, data: draft, updated_at: new Date().toISOString() }),
      });
      if (!r.ok) throw new Error(`Supabase : écriture refusée (HTTP ${r.status}).`);
      if (((await r.json()) as unknown[]).length === 1) {
        this.cache = { version: version + 1, db: draft };
        return result;
      }
      this.cache = null; // version dépassée : une autre instance a écrit, on rejoue
      await new Promise((res) => setTimeout(res, 20 + Math.random() * 60 * (attempt + 1)));
    }
    throw new Error('Base de données très sollicitée : réessayez dans un instant.');
  }
}

/** Crée le compte administrateur attendu s'il manque. Renvoie true si la base a changé. */
function ensureAdmin(db: Db): boolean {
  const cfg = getConfig();
  // Un compte personnalisé (ADMIN_EMAIL / ADMIN_PASSWORD) remplace le compte de démonstration, dans tous les modes.
  // Avec Clerk, les comptes vivent chez Clerk : aucun compte local n'est créé, et le compte de démo est supprimé.
  const wanted = clerkEnabled() ? null : (customAdmin(cfg) ?? (cfg.mode === 'demo' ? DEMO_ADMIN : null));
  let changed = false;
  if (wanted?.email !== DEMO_ADMIN.email && db.users.some((u) => u.email === DEMO_ADMIN.email)) {
    // Le compte de démonstration (identifiants publics) ne doit plus exister, ni ses sessions.
    const demoIds = db.users.filter((u) => u.email === DEMO_ADMIN.email).map((u) => u.id);
    db.users = db.users.filter((u) => u.email !== DEMO_ADMIN.email);
    db.sessions = db.sessions.filter((x) => !demoIds.includes(x.userId));
    changed = true;
  }
  if (!wanted || db.users.some((u) => u.email === wanted.email)) return changed;
  const { hash, salt } = hashPassword(wanted.password);
  db.users.push({
    id: newId('usr'),
    email: wanted.email,
    name: 'Administrateur',
    role: 'admin',
    passwordHash: hash,
    salt,
    active: true,
    createdAt: Date.now(),
  });
  return true;
}

const g = globalThis as unknown as { __illicoStore?: { key: string; store: Store; ready: Promise<void> } };

export function storageKind(): 'supabase (stockage)' | 'supabase (table SQL)' | 'fichier' {
  const cfg = getConfig();
  return !cfg.supabaseUrl ? 'fichier' : cfg.supabaseBackend === 'table' ? 'supabase (table SQL)' : 'supabase (stockage)';
}

function instance() {
  const cfg = getConfig();
  const key = cfg.supabaseUrl ? `supabase:${cfg.supabaseBackend}:${cfg.supabaseUrl}:${cfg.supabasePrefix}` : `file:${cfg.dataDir}`;
  if (!g.__illicoStore || g.__illicoStore.key !== key) {
    let store: Store;
    if (!cfg.supabaseUrl) store = new FileStore(cfg.dataDir);
    else {
      const storage = new SupabaseStore(cfg.supabaseUrl, cfg.supabaseSecretKey!, cfg.supabasePrefix);
      // En mode table, la première initialisation reprend les données déjà présentes dans le stockage.
      store = cfg.supabaseBackend === 'table' ? new PostgresStore(cfg.supabaseUrl, cfg.supabaseSecretKey!, cfg.supabasePrefix, () => storage.peek()) : storage;
    }
    // Une seule fois par processus : s'assurer que le compte administrateur existe (sans écrire s'il est déjà là).
    const ready = store.read().then(async (db) => {
      if (ensureAdmin(structuredClone(db))) await store.tx((d) => void ensureAdmin(d));
    });
    ready.catch(() => {
      if (g.__illicoStore?.store === store) g.__illicoStore = undefined; // on réessaiera à la prochaine requête
    });
    g.__illicoStore = { key, store, ready };
  }
  return g.__illicoStore;
}

/** Accès à la base. Les deux méthodes sont asynchrones : toujours `await`. */
export function getStore(): Store {
  const { store, ready } = instance();
  return {
    read: async (opts) => (await ready, store.read(opts)),
    tx: async (fn) => (await ready, store.tx(fn)),
  };
}
