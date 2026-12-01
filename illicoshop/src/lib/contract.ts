// Vocabulaire commun au contrat imprimable et au parcours départ / retour sur téléphone :
// les deux écrivent dans les mêmes champs du contrat (reservation.contract.fields).

export const FUEL_LEVELS = ['Plein', '3/4', '1/2', '1/4', 'Réserve'] as const;
export const CLEANLINESS = ['Intérieur propre', 'Extérieur propre'] as const;
export const EQUIPMENT = ['Clés', 'Carte grise', 'Attestation d’assurance', 'Constat amiable', 'Gilet et triangle', 'Roue de secours ou kit', 'Sangles'] as const;

/** « Carte grise » → « carte_grise » : nom de champ stable pour une case à cocher. */
export const slug = (label: string) =>
  label
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
    .toLowerCase()
    .slice(0, 30);

/** Nom du champ d'une case : `cb_<groupe>_<libellé>`, ex. `cb_dep_eq_cles`. */
export const boxKey = (group: string, label: string) => `cb_${group}_${slug(label)}`;
