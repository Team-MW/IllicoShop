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

export function seedVehicles(now: number): Vehicle[] {
  const proposals: Vehicle[] = ['U03', 'U04', 'U05', 'U06', 'U07'].map((id, i) => ({
    ...blank,
    id,
    name: `Utilitaire proposé n° ${i + 3}`,
    category: 'fourgon',
    status: 'brouillon',
    confirmed: false,
    note: 'Véhicule proposé, non confirmé par l’agence : modèle, tarif et caractéristiques à définir.',
    createdAt: now,
  }));
  return [
    {
      ...blank,
      id: 'U01',
      name: 'Renault Master L2H2',
      category: 'fourgon',
      status: 'publie',
      confirmed: true,
      description: 'Fourgon tôlé polyvalent, adapté aux déménagements et au transport de matériel.',
      pricePerDayCents: 8000,
      license: 'B',
      tailLift: false,
      photos: [
        {
          url: '/vehicles/renault-master-1.jpg',
          credit: 'LuvsMG481',
          license: 'CC BY-SA 4.0',
          sourceUrl: 'https://commons.wikimedia.org/wiki/File:2022_Renault_Master_LWB_front.jpg',
        },
        {
          url: '/vehicles/renault-master-2.jpg',
          credit: 'Spielvogel',
          license: 'CC0',
          sourceUrl: 'https://commons.wikimedia.org/wiki/File:Renault_Master_III_2018.jpg',
        },
        {
          url: '/vehicles/renault-master-3.jpg',
          credit: 'LuvsMG481',
          license: 'CC BY-SA 4.0',
          sourceUrl: 'https://commons.wikimedia.org/wiki/File:2022_Renault_Master_LWB_rear.jpg',
        },
      ],
      createdAt: now,
    },
    {
      ...blank,
      id: 'U02',
      name: 'Fiat Ducato caisse + hayon',
      category: 'caisse_hayon',
      status: 'publie',
      confirmed: true,
      note: 'Modèle exact à confirmer par l’agence.',
      description: 'Camion caisse avec hayon élévateur, pour les charges lourdes et volumineuses.',
      pricePerDayCents: 12000,
      license: 'B',
      tailLift: true,
      createdAt: now,
    },
    ...proposals,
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
