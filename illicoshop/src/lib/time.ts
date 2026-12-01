// Stockage en UTC, affichage en Europe/Paris (heure d'été / d'hiver gérée).

const TZ = 'Europe/Paris';
export const HOUR = 3_600_000;
export const DAY = 86_400_000;

const partsFmt = new Intl.DateTimeFormat('en-GB', {
  timeZone: TZ,
  hourCycle: 'h23',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
});

export interface LocalParts {
  y: number;
  m: number;
  d: number;
  h: number;
  min: number;
}

export function utcMsToParisParts(utcMs: number): LocalParts {
  const p: Record<string, number> = {};
  for (const part of partsFmt.formatToParts(new Date(utcMs))) {
    if (part.type !== 'literal') p[part.type] = Number(part.value);
  }
  return { y: p.year, m: p.month, d: p.day, h: p.hour, min: p.minute };
}

/**
 * Convertit une heure locale de Paris en UTC.
 * Renvoie `null` si l'heure n'existe pas (ex. 02:30 le jour du passage à l'heure
 * d'été) ou si la date est invalide. Pour une heure ambiguë (passage à l'heure
 * d'hiver), la première occurrence est retenue.
 */
export function parisLocalToUtcMs(y: number, m: number, d: number, h: number, min: number): number | null {
  if (![y, m, d, h, min].every(Number.isInteger)) return null;
  const naive = Date.UTC(y, m - 1, d, h, min);
  for (const offsetHours of [2, 1]) {
    const candidate = naive - offsetHours * HOUR;
    const p = utcMsToParisParts(candidate);
    if (p.y === y && p.m === m && p.d === d && p.h === h && p.min === min) return candidate;
  }
  return null;
}

/** Analyse « AAAA-MM-JJTHH:mm » (heure de Paris). */
export function parseParisInput(value: string | null | undefined): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value ?? '');
  if (!m) return null;
  return parisLocalToUtcMs(+m[1], +m[2], +m[3], +m[4], +m[5]);
}

const pad = (n: number) => String(n).padStart(2, '0');

export function toParisInput(utcMs: number): string {
  const p = utcMsToParisParts(utcMs);
  return `${p.y}-${pad(p.m)}-${pad(p.d)}T${pad(p.h)}:${pad(p.min)}`;
}

/** Heure « murale » de Paris exprimée comme un instant UTC fictif (pour compter des durées locales). */
export function parisWallClockMs(utcMs: number): number {
  const p = utcMsToParisParts(utcMs);
  return Date.UTC(p.y, p.m - 1, p.d, p.h, p.min);
}

export function parisYear(utcMs: number): number {
  return utcMsToParisParts(utcMs).y;
}

/** Début (00:00 Paris) du jour contenant l'instant donné, décalé de `addDays`. */
export function parisDayStart(utcMs: number, addDays = 0): number {
  const p = utcMsToParisParts(utcMs);
  const shifted = new Date(Date.UTC(p.y, p.m - 1, p.d + addDays));
  return parisLocalToUtcMs(shifted.getUTCFullYear(), shifted.getUTCMonth() + 1, shifted.getUTCDate(), 0, 0)!;
}

const dateFmt = new Intl.DateTimeFormat('fr-FR', { timeZone: TZ, weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
const shortDateFmt = new Intl.DateTimeFormat('fr-FR', { timeZone: TZ, day: '2-digit', month: '2-digit', year: 'numeric' });
const timeFmt = new Intl.DateTimeFormat('fr-FR', { timeZone: TZ, hour: '2-digit', minute: '2-digit' });

export const fmtDate = (utcMs: number) => dateFmt.format(new Date(utcMs));
export const fmtShortDate = (utcMs: number) => shortDateFmt.format(new Date(utcMs));
export const fmtTime = (utcMs: number) => timeFmt.format(new Date(utcMs)).replace(':', ' h ');
export const fmtDateTime = (utcMs: number) => `${fmtDate(utcMs)} à ${fmtTime(utcMs)}`;
export const fmtShortDateTime = (utcMs: number) => `${fmtShortDate(utcMs)} ${timeFmt.format(new Date(utcMs))}`;

/** Même heure locale de Paris, `days` jours plus tard (ou plus tôt). Gère le changement d'heure. */
export function addParisDays(utcMs: number, days: number): number {
  const p = utcMsToParisParts(utcMs);
  const d = new Date(Date.UTC(p.y, p.m - 1, p.d + days));
  const local = parisLocalToUtcMs(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate(), p.h, p.min);
  // Les secondes et millisecondes de l'instant d'origine sont conservées.
  return local === null ? utcMs + days * DAY : local + (((utcMs % 60_000) + 60_000) % 60_000);
}
