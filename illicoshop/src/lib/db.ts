import fs from 'node:fs';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { DEMO_ADMIN, getConfig } from './config';
import { hashPassword } from './password';
import { defaultSettings, seedOptions, seedVehicles } from './seed';
import type { Db } from './types';

const DB_VERSION = 1;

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

/** Migrations : complète une base plus ancienne sans rien écraser. */
function migrate(db: Db): Db {
  const fresh = emptyDb(Date.now());
  const merged = { ...fresh, ...db } as Db;
  merged.settings = { ...fresh.settings, ...db.settings, agency: { ...fresh.settings.agency, ...db.settings?.agency } };
  merged.version = DB_VERSION;
  return merged;
}

/**
 * Base JSON sur disque.
 * - Écriture atomique : fichier temporaire puis `rename`.
 * - `tx` est synchrone : « vérifier puis écrire » ne peut pas être entrelacé avec
 *   une autre requête, ce qui rend la création d'une réservation atomique.
 */
export class Store {
  private file: string;
  private data: Db | null = null;
  private mtime = 0;

  constructor(dir: string) {
    fs.mkdirSync(dir, { recursive: true });
    this.file = path.join(dir, 'db.json');
    if (!fs.existsSync(this.file)) this.write(emptyDb(Date.now()));
    this.tx((db) => ensureAdmin(db));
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

  /** Lecture seule : ne pas modifier l'objet renvoyé. */
  read(): Db {
    return this.load();
  }

  tx<T>(fn: (db: Db) => T): T {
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

function ensureAdmin(db: Db): void {
  const cfg = getConfig();
  const wanted =
    cfg.mode === 'production'
      ? cfg.adminEmail && cfg.adminPassword && cfg.adminPassword.length >= 12
        ? { email: cfg.adminEmail.toLowerCase(), password: cfg.adminPassword }
        : null
      : DEMO_ADMIN;
  if (cfg.mode === 'production') {
    // Le compte de démonstration ne doit jamais exister en production.
    db.users = db.users.filter((u) => u.email !== DEMO_ADMIN.email);
  }
  if (!wanted || db.users.some((u) => u.email === wanted.email)) return;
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
}

const g = globalThis as unknown as { __illicoStore?: { dir: string; store: Store } };

export function getStore(): Store {
  const dir = getConfig().dataDir;
  if (!g.__illicoStore || g.__illicoStore.dir !== dir) g.__illicoStore = { dir, store: new Store(dir) };
  return g.__illicoStore.store;
}
