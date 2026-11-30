import { validatePeriod } from './services';
import { DAY, parisDayStart, parseParisInput, toParisInput, HOUR } from './time';

export interface Period {
  debut: string;
  fin: string;
  startUtc: number | null;
  endUtc: number | null;
  error: string | null;
  /** true si le client a choisi lui-même ses dates. */
  chosen: boolean;
}

/** Par défaut : demain 9 h → après-demain 9 h (heure de Paris). */
export function defaultPeriod(now: number): { debut: string; fin: string } {
  const start = parisDayStart(now, 1) + 9 * HOUR;
  return { debut: toParisInput(start), fin: toParisInput(parisDayStart(now, 2) + 9 * HOUR) };
}

export function readPeriod(sp: Record<string, string | string[] | undefined>, now = Date.now()): Period {
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const def = defaultPeriod(now);
  const chosen = !!one(sp.debut) && !!one(sp.fin);
  const debut = one(sp.debut) || def.debut;
  const fin = one(sp.fin) || def.fin;
  const startUtc = parseParisInput(debut);
  const endUtc = parseParisInput(fin);
  return { debut, fin, startUtc, endUtc, error: validatePeriod(startUtc, endUtc, now), chosen };
}

export const periodQuery = (p: { debut: string; fin: string }) => `debut=${encodeURIComponent(p.debut)}&fin=${encodeURIComponent(p.fin)}`;
export { DAY };

export const todayParis = (now = Date.now()) => toParisInput(now).slice(0, 10);
