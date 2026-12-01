import type { RentalOption, Settings, Vehicle } from './types';

// Règle : ne rien inventer. Tout ce que l'agence n'a pas confirmé reste `null`
// (affiché « à confirmer ») et modifiable dans l'espace agence.

export function defaultSettings(): Settings {
  return {
    agency: {
      name: 'IllicoShop',
      legalName: null,
      address: '3 rue Émile Baudot',
      zip: '31770',
      city: 'Colomiers',
      phone: null,
      email: null,
      hours: null,
      siret: null,
    },
    paymentMode: 'integral',
    advancePercent: 30,
    depositAuthLeadDays: 2,
    depositAuthValidityDays: 6,
    prepMinutes: 60,
    pricesIncludeVat: null,
    contractTerms: null,
  };
}

const blank = {
  note: null,
  description: null,
  pricePerDayCents: null,
  depositCents: null,
  includedKmPerDay: null,
  extraKmCents: null,
  seats: null,
  fuel: null,
  license: null,
  volumeM3: null,
  payloadKg: null,
  tailLift: null,
  photos: [],
} satisfies Partial<Vehicle>;

/**
 * Tarifs journaliers par défaut (en centimes), modifiables dans l'espace agence.
 * Repère : prix « à partir de » relevés chez les loueurs concurrents en décembre 2026, moins 10 €
 * (fourgon 10-18 m³ dès 81 €, grand fourgon dès 90 €, 20 m³ avec hayon dès 109 €, porteur 19 t dès 289 €).
 */
export const DEFAULT_PRICES: Record<string, number> = {
  U01: 7100, // Renault Master L2H2
  U02: 9900, // Fiat Ducato caisse + hayon
  U03: 7100, // Peugeot Boxer
  U04: 7100, // Fiat Ducato
  U05: 8000, // Mercedes Sprinter III
  U06: 8000, // Fourgon Iveco
  U07: 8000, // Fourgon Iveco (2)
  C01: 19000, // Renault Midlum (pas de prix concurrent trouvé : estimation)
  C02: 27900, // Renault Premium
};

/** Anciens tarifs par défaut : sert à ne remplacer que les prix que l'agence n'a pas modifiés. */
export const PREVIOUS_DEFAULT_PRICES: Record<string, number> = { U01: 8000, U02: 12000, U03: 8000, U04: 8000, U05: 9500, U06: 9000, U07: 9000, C02: 26000 };

const wm = (file: string, url: string, credit: string, license: string) => ({ url: `/vehicles/${file}`, credit, license, sourceUrl: `https://commons.wikimedia.org/wiki/File:${url}` });

/**
 * Parc de l'agence. Seuls le modèle et la catégorie sont connus : tarifs, cautions, permis et
 * caractéristiques restent `null` (« à confirmer ») jusqu'à ce que l'agence les renseigne.
 * Un véhicule sans tarif est visible sur le site (« tarif sur demande ») mais pas réservable en ligne.
 * Les immatriculations ne figurent pas ici : elles se saisissent dans l'espace agence (usage interne).
 */
export function seedVehicles(now: number): Vehicle[] {
  const INDICATIVE = 'Caractéristiques indicatives du modèle : la version exacte et la caution sont à confirmer par l’agence.';
  const van = { seats: 3, fuel: 'Diesel', license: 'B', tailLift: false } satisfies Partial<Vehicle>;
  // Tarifs journaliers de départ, estimés d'après les prix habituels du marché : à ajuster par l'agence.
  const price = (id: string) => ({ pricePerDayCents: DEFAULT_PRICES[id] ?? null });
  const fleet = (id: string, name: string, category: Vehicle['category'], description: string, specs: Partial<Vehicle>, photos: Vehicle['photos']): Vehicle => ({
    ...blank,
    id,
    name,
    category,
    status: 'publie',
    confirmed: true,
    description,
    note: INDICATIVE,
    ...specs,
    photos,
    createdAt: now,
  });
  return [
    {
      ...blank,
      id: 'U01',
      name: 'Renault Master L2H2',
      category: 'fourgon',
      status: 'publie',
      confirmed: true,
      description: 'Fourgon tôlé polyvalent, adapté aux déménagements et au transport de matériel.',
      pricePerDayCents: DEFAULT_PRICES.U01,
      license: 'B',
      seats: 3,
      fuel: 'Diesel',
      volumeM3: 10.8,
      tailLift: false,
      photos: [
        wm('renault-master-1.jpg', '2022_Renault_Master_LWB_front.jpg', 'LuvsMG481', 'CC BY-SA 4.0'),
        wm('renault-master-2.jpg', 'Renault_Master_III_2018.jpg', 'Spielvogel', 'CC0'),
        wm('renault-master-3.jpg', '2022_Renault_Master_LWB_rear.jpg', 'LuvsMG481', 'CC BY-SA 4.0'),
      ],
      createdAt: now,
    },
    {
      ...blank,
      id: 'U02',
      name: 'Fiat Ducato caisse + hayon',
      category: 'caisse_hayon',
      // En brouillon tant qu'il n'a pas de photo : l'agence le publie depuis son espace une fois la photo ajoutée.
      status: 'brouillon',
      confirmed: true,
      note: 'Modèle exact à confirmer par l’agence.',
      description: 'Camion caisse avec hayon élévateur, pour les charges lourdes et volumineuses.',
      pricePerDayCents: DEFAULT_PRICES.U02,
      license: 'B',
      seats: 3,
      fuel: 'Diesel',
      tailLift: true,
      createdAt: now,
    },
    fleet('U03', 'Peugeot Boxer', 'fourgon', 'Fourgon tôlé 3 places, pour le transport de marchandises, de matériel ou un déménagement. Volume utile de 8 à 17 m³ selon la version. Se conduit avec le permis B.', { ...van, ...price('U03') }, [
      wm('peugeot-boxer-1.jpg', 'Peugeot_Boxer_Kastenwagen_L3H2_(III,_2._Facelift)_–_f_11102025.jpg', 'M 93', 'CC BY-SA 3.0 de'),
    ]),
    fleet('U04', 'Fiat Ducato', 'fourgon', 'Fourgon tôlé 3 places, pratique et maniable, pour vos transports et déménagements. Volume utile de 8 à 17 m³ selon la version. Se conduit avec le permis B.', { ...van, ...price('U04') }, [
      wm('fiat-ducato-1.jpg', 'Fiat_Ducato_Kastenwagen_L2_(III,_Facelift)_–_f_16082025.jpg', 'M 93', 'CC BY-SA 3.0 de'),
      wm('fiat-ducato-2.jpg', 'Fiat_Ducato_Kastenwagen_L2_(III,_Facelift)_–_h_16082025.jpg', 'M 93', 'CC BY-SA 3.0 de'),
    ]),
    fleet('U05', 'Mercedes Sprinter III', 'fourgon', 'Grand fourgon tôlé 3 places, confortable sur les longs trajets et adapté aux chargements volumineux. Volume utile jusqu’à 17 m³ selon la version. Se conduit avec le permis B.', { ...van, ...price('U05') }, [
      wm('mercedes-sprinter-1.jpg', '2018_MB_Sprinter_2.jpg', 'Herranderssvensson', 'CC BY-SA 3.0'),
      wm('mercedes-sprinter-2.jpg', '2018_MB_Sprinter_4.jpg', 'Herranderssvensson', 'CC BY-SA 3.0'),
    ]),
    fleet('U06', 'Fourgon Iveco', 'fourgon', 'Fourgon tôlé 3 places, robuste, pour le transport de charges et de matériel. Volume utile jusqu’à 19,6 m³ selon la version.', { ...van, license: 'B (jusqu’à 3,5 t de PTAC)', ...price('U06') }, [
      wm('iveco-1.jpg', '2014_Iveco_Daily_35_S13_MWB_2.3.jpg', 'Vauxford', 'CC BY-SA 4.0'),
    ]),
    fleet('U07', 'Fourgon Iveco (2)', 'fourgon', 'Fourgon tôlé 3 places, robuste, pour le transport de charges et de matériel. Volume utile jusqu’à 19,6 m³ selon la version.', { ...van, license: 'B (jusqu’à 3,5 t de PTAC)', ...price('U07') }, [
      wm('iveco-2.jpg', 'Iveco_Daily_(2019)_IMG_5686.jpg', 'Alexander Migl', 'CC BY-SA 4.0'),
    ]),
    fleet('C01', 'Renault Midlum', 'camion', 'Camion porteur avec caisse, pour les transports volumineux et les gros déménagements. Poids lourd de 7,5 à 18 tonnes de PTAC selon la version : il ne se conduit pas avec le permis B.', { fuel: 'Diesel', license: 'C1 ou C selon le PTAC', ...price('C01') }, [
      wm('renault-midlum-1.jpg', 'Renault_Midlum_livraison_blanc_-_Strasbourg.JPG', 'Kevin.B', 'CC BY-SA 3.0'),
    ]),
    fleet('C02', 'Renault Premium', 'camion', 'Camion porteur de grande capacité avec caisse, pour les charges importantes. Poids lourd : il se conduit avec le permis C.', { fuel: 'Diesel', license: 'C', ...price('C02') }, [
      wm('renault-premium-1.jpg', 'Renault_Premium_de_la_gendarmerie_mobile.jpg', 'Domenjod', 'CC BY-SA 3.0'),
    ]),
    {
      ...blank,
      id: 'R01',
      name: 'Remorque',
      category: 'remorque',
      status: 'brouillon',
      confirmed: false,
      note: 'Remorque proposée, non confirmée par l’agence : tarif et caractéristiques à définir.',
      createdAt: now,
    },
  ];
}

/** Options proposées sans tarif : inactives tant que l'agence n'a pas fixé de prix. */
export function seedOptions(): RentalOption[] {
  return [
    { id: 'opt_diable', label: 'Diable', priceCents: null, mode: 'forfait', active: false },
    { id: 'opt_sangles', label: 'Sangles d’arrimage', priceCents: null, mode: 'forfait', active: false },
    { id: 'opt_couvertures', label: 'Couvertures de protection', priceCents: null, mode: 'forfait', active: false },
    { id: 'opt_siege', label: 'Siège enfant', priceCents: null, mode: 'jour', active: false },
  ];
}
