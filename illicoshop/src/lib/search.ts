import { CATEGORY_LABEL } from './format';
import type { Vehicle } from './types';

/** Minuscules, sans accents ni ponctuation : « Caisse + Hayon 20 m³ » → « caisse hayon 20 m3 ». */
export const fold = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/³/g, '3')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/** Tout ce qu'on peut chercher sur un véhicule : modèle, catégorie, description et caractéristiques. */
export function vehicleHaystack(v: Vehicle, opts: { internal?: boolean } = {}): string {
  const parts = [
    v.id,
    v.name,
    CATEGORY_LABEL[v.category],
    v.category === 'caisse_hayon' ? 'camion caisse demenagement' : v.category === 'fourgon' ? 'fourgon utilitaire camionnette' : v.category === 'camion' ? 'camion porteur poids lourd' : 'remorque',
    v.description ?? '',
    v.note ?? '',
    v.fuel ?? '',
    v.license ? `permis ${v.license}` : '',
    v.volumeM3 !== null ? `${v.volumeM3} m3 ${Math.round(v.volumeM3)}m3 ${Math.round(v.volumeM3)} m3` : '',
    v.payloadKg !== null ? `${v.payloadKg} kg` : '',
    v.seats !== null ? `${v.seats} places` : '',
    v.tailLift ? 'hayon elevateur' : '',
    v.pricePerDayCents !== null ? `${Math.round(v.pricePerDayCents / 100)} euros` : '',
    // Immatriculation et état : uniquement dans l'espace agence, jamais sur le site public.
    opts.internal ? `${v.plate ?? ''} ${(v.plate ?? '').replace(/[^a-z0-9]/gi, '')} ${v.status === 'publie' ? 'publie en ligne' : 'brouillon hors site'}` : '',
  ];
  return fold(parts.join(' '));
}

/**
 * Chaque mot de la recherche doit se retrouver (« boxer 12 m3 », « permis c hayon »…) :
 * - un mot très court (1 ou 2 caractères, ex. « c », « 12 ») doit correspondre à un mot entier, sinon « c » ramènerait tout ;
 * - un mot de 3 caractères doit commencer un mot ;
 * - à partir de 4 caractères, il peut se trouver n'importe où (« urand » trouve « Durand »).
 */
export function matches(haystack: string, query: string): boolean {
  const hay = ` ${haystack} `;
  return fold(query)
    .split(' ')
    .filter(Boolean)
    .every((w) => (w.length <= 2 ? hay.includes(` ${w} `) : w.length === 3 ? hay.includes(` ${w}`) : hay.includes(w)));
}

export const vehicleMatches = (v: Vehicle, query: string, opts: { internal?: boolean } = {}) => !query.trim() || matches(vehicleHaystack(v, opts), query);
