import path from 'node:path';

export interface AppConfig {
  mode: 'demo' | 'production';
  publicUrl: string;
  dataDir: string;
  stripeSecretKey: string | null;
  stripeWebhookSecret: string | null;
  adminEmail: string | null;
  adminPassword: string | null;
  /** true = stockage temporaire (hébergement sans disque persistant) : les données peuvent disparaître. */
  ephemeralStorage: boolean;
  supabaseUrl: string | null;
  supabaseSecretKey: string | null;
  /** Préfixe des fichiers d'état dans le bucket (permet d'isoler des tests). */
  supabasePrefix: string;
  /** 'storage' (défaut, aucun SQL requis) ou 'table' (table Postgres créée par db/001_etat_application.sql). */
  supabaseBackend: 'storage' | 'table';
}

export const DEMO_ADMIN = { email: 'admin@illicoshop.local', password: 'illico-demo-2026' };

export function getConfig(): AppConfig {
  const env = process.env;
  const mode = env.APP_MODE === 'production' ? 'production' : 'demo';
  const port = env.PORT || '3000';
  // Hébergement serverless (Vercel, Lambda…) : le disque est en lecture seule, seul /tmp est inscriptible
  // et il n'est ni durable ni partagé entre instances. Sans DATA_DIR explicite, on s'y replie pour la démo.
  const serverless = !!(env.VERCEL || env.AWS_LAMBDA_FUNCTION_NAME);
  const supabase = !!(env.SUPABASE_URL && env.SUPABASE_SECRET_KEY);
  const ephemeralStorage = serverless && !env.DATA_DIR && !supabase;
  const vercelUrl = env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${env.VERCEL_PROJECT_PRODUCTION_URL}` : null;
  return {
    mode,
    publicUrl: (env.PUBLIC_URL || vercelUrl || `http://localhost:${port}`).replace(/\/+$/, ''),
    dataDir: env.DATA_DIR ? path.resolve(env.DATA_DIR) : ephemeralStorage ? '/tmp/illicoshop-data' : path.join(process.cwd(), 'data'),
    ephemeralStorage,
    supabaseUrl: supabase ? env.SUPABASE_URL!.replace(/\/+$/, '') : null,
    supabaseSecretKey: supabase ? env.SUPABASE_SECRET_KEY! : null,
    supabasePrefix: env.SUPABASE_STATE_PREFIX || 'db',
    supabaseBackend: env.SUPABASE_STATE === 'table' ? 'table' : 'storage',
    stripeSecretKey: env.STRIPE_SECRET_KEY || null,
    stripeWebhookSecret: env.STRIPE_WEBHOOK_SECRET || null,
    adminEmail: env.ADMIN_EMAIL || null,
    adminPassword: env.ADMIN_PASSWORD || null,
  };
}

/** En production, toute variable manquante empêche le démarrage : aucun paiement simulé possible. */
export function configErrors(cfg: AppConfig = getConfig()): string[] {
  if (cfg.mode !== 'production') return [];
  const errors: string[] = [];
  if (!cfg.adminEmail) errors.push('ADMIN_EMAIL manquant');
  // Avec Clerk, le mot de passe est géré par Clerk : seul l'e-mail du premier administrateur est nécessaire.
  if (!clerkEnabled() && (!cfg.adminPassword || cfg.adminPassword.length < 12)) errors.push('ADMIN_PASSWORD manquant ou trop court (12 caractères minimum)');
  if (!cfg.stripeSecretKey) errors.push('STRIPE_SECRET_KEY manquant');
  if (!cfg.stripeWebhookSecret) errors.push('STRIPE_WEBHOOK_SECRET manquant');
  if (!process.env.PUBLIC_URL) errors.push('PUBLIC_URL manquant');
  // Jamais de vrais paiements sur une base qui peut s'effacer à tout moment.
  if (cfg.ephemeralStorage) errors.push('stockage non persistant (hébergement serverless) : une base de données durable est requise');
  return errors;
}

export function assertConfig(): void {
  const errors = configErrors();
  if (errors.length) throw new Error(`Configuration de production invalide : ${errors.join(' ; ')}.`);
}

export function paymentProviderName(cfg: AppConfig = getConfig()): 'stripe' | 'simulation' {
  if (cfg.stripeSecretKey) return 'stripe';
  if (cfg.mode === 'production') throw new Error('Paiement simulé interdit en production.');
  return 'simulation';
}

/** Compte administrateur personnalisé (ADMIN_EMAIL + ADMIN_PASSWORD d'au moins 12 caractères), utilisable dans tous les modes. */
export function customAdmin(cfg: AppConfig = getConfig()): { email: string; password: string } | null {
  return cfg.adminEmail && cfg.adminPassword && cfg.adminPassword.length >= 12 ? { email: cfg.adminEmail.toLowerCase(), password: cfg.adminPassword } : null;
}

/** true tant que le compte de démonstration (identifiants publics) est celui qui donne accès à l'espace agence. */
export function demoAccountActive(cfg: AppConfig = getConfig()): boolean {
  return cfg.mode === 'demo' && !customAdmin(cfg) && !clerkEnabled();
}

/**
 * Connexion de l'espace agence déléguée à Clerk quand ses deux clés sont définies.
 * Sinon, connexion locale (e-mail + mot de passe stockés dans la base).
 */
export function clerkEnabled(): boolean {
  return !!(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY && process.env.CLERK_SECRET_KEY);
}

/** Domaine de l'API Clerk, déduit de la clé publique (sert à l'autoriser dans la CSP). */
export function clerkFrontendHost(): string | null {
  const m = /^pk_(?:test|live)_(.+)$/.exec(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY ?? '');
  if (!m) return null;
  try {
    const host = atob(m[1]).replace(/\$$/, '');
    return /^[a-z0-9.-]+$/i.test(host) ? host : null;
  } catch {
    return null;
  }
}

/** true si le site est exposé sur Internet (et non sur le poste du développeur). */
export function isHosted(cfg: AppConfig = getConfig()): boolean {
  return !/^https?:\/\/(localhost|127\.0\.0\.1)(:|$)/.test(cfg.publicUrl);
}

/**
 * Adresse du site à mettre dans les e-mails : toujours le site en ligne, jamais « localhost »,
 * même quand un e-mail part d'un poste de développement (MAIL_SITE_URL permet de la changer, ex. nom de domaine définitif).
 */
export function mailSiteUrl(): string {
  const cfg = getConfig();
  const explicit = process.env.MAIL_SITE_URL?.trim();
  if (explicit) return explicit.replace(/\/+$/, '');
  return /^https?:\/\/(localhost|127\.0\.0\.1)(:|$)/.test(cfg.publicUrl) ? 'https://illicoshop.vercel.app' : cfg.publicUrl;
}
