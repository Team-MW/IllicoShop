// Règles de saisie communes au navigateur (champs) et au serveur (contrôle final, jamais contourné).

/** Téléphone : 10 chiffres en France (06 12 34 56 78), ou format international (+33 6 12 34 56 78, +32…). */
export const PHONE_HINT = '10 chiffres, ex. 06 12 34 56 78, ou +33…';

export function formatPhone(raw: string): string {
  const plus = raw.trim().startsWith('+');
  const digits = raw.replace(/\D/g, '');
  if (plus) {
    if (digits.startsWith('33')) {
      const nat = digits.slice(2, 11);
      return `+33${nat ? ' ' : ''}${nat.slice(0, 1)}${nat.slice(1).replace(/(\d{2})(?=\d)/g, '$1 ').replace(/^/, nat.length > 1 ? ' ' : '')}`.trim();
    }
    return `+${digits.slice(0, 15)}`;
  }
  return digits.slice(0, 10).replace(/(\d{2})(?=\d)/g, '$1 ');
}

export function isValidPhone(p: string): boolean {
  const s = p.replace(/[\s.\-()]/g, '');
  return /^0[1-9]\d{8}$/.test(s) || /^\+33[1-9]\d{8}$/.test(s) || /^\+(?!33)[1-9]\d{7,14}$/.test(s);
}

/** Numéro de permis : lettres et chiffres uniquement, 5 à 16 caractères (permis français : 12 ; certains permis étrangers : jusqu'à 16). */
export const LICENSE_MIN = 5;
export const LICENSE_MAX = 16;
/** Pièce d'identité : lettres et chiffres, 6 à 12 caractères (carte d'identité : 9 ou 12, passeport : 9). */
export const ID_MIN = 6;
export const ID_MAX = 12;

export const normalizeDoc = (raw: string, max: number) =>
  raw
    .toUpperCase()
    .normalize('NFD')
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, max);

export const isValidLicense = (v: string) => new RegExp(`^[A-Z0-9]{${LICENSE_MIN},${LICENSE_MAX}}$`).test(v);
export const isValidIdNumber = (v: string) => new RegExp(`^[A-Z0-9]{${ID_MIN},${ID_MAX}}$`).test(v);

/** Nom : lettres (accents compris), espaces, apostrophes, traits d'union, points, « & » et parenthèses ; pas de chiffres. */
export const cleanName = (raw: string) => raw.replace(/[^\p{L}\s'’.\-&()]/gu, '').replace(/\s{2,}/g, ' ').slice(0, 120);
export const isValidName = (v: string) => /^\p{L}[\p{L}\s'’.\-&()]{1,119}$/u.test(v.trim());

const iso = (d: Date) => d.toISOString().slice(0, 10);
const yearsAgo = (n: number, now = new Date()) => new Date(Date.UTC(now.getUTCFullYear() - n, now.getUTCMonth(), now.getUTCDate()));

/** Bornes des dates (format AAAA-MM-JJ) : conducteur majeur, permis déjà délivré. */
export const birthDateMax = (now = new Date()) => iso(yearsAgo(18, now));
export const BIRTH_DATE_MIN = '1920-01-01';
export const licenseDateMax = (now = new Date()) => iso(now);
export const LICENSE_DATE_MIN = '1950-01-01';

export function birthDateError(d: string, now = new Date()): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return 'Date de naissance invalide.';
  if (d < BIRTH_DATE_MIN) return 'Date de naissance invalide.';
  if (d > birthDateMax(now)) return 'Le conducteur doit être majeur.';
  return null;
}

export function licenseDateError(d: string, _birth?: string, now = new Date()): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return 'Date de délivrance du permis invalide.';
  if (d < LICENSE_DATE_MIN || d > licenseDateMax(now)) return 'Date de délivrance du permis invalide.';
  return null;
}
