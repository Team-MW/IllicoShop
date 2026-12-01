// Pages de contenu du site : une seule liste, utilisée par le menu, le pied de page et le plan du site.

export const RENTAL_PAGES = [
  { href: '/location-fourgon-toulouse', label: 'Location de fourgon', short: 'Fourgons' },
  { href: '/location-camion-hayon-toulouse', label: 'Location de camion avec hayon', short: 'Camion avec hayon' },
  { href: '/location-camion-toulouse', label: 'Location de camion poids lourd', short: 'Camions poids lourds' },
  { href: '/location-utilitaire-demenagement-toulouse', label: 'Utilitaire pour un déménagement', short: 'Déménagement' },
  { href: '/location-utilitaire-toulouse', label: 'Location d’utilitaire à Toulouse', short: 'Utilitaire à Toulouse' },
] as const;

export const GUIDE_PAGES = [
  { href: '/guide/quel-utilitaire-choisir', label: 'Quel utilitaire choisir ?', summary: 'Volume, hayon, type de véhicule : les bons repères pour ne louer ni trop petit ni trop grand.' },
  { href: '/guide/permis-utilitaire', label: 'Quel permis pour conduire un utilitaire ?', summary: 'Permis B, C1 ou C : ce que la réglementation prévoit selon le poids du véhicule.' },
  { href: '/guide/caution-location-utilitaire', label: 'Caution : comment ça marche ?', summary: 'L’empreinte bancaire expliquée simplement : quand elle est prise, quand elle est libérée.' },
  { href: '/guide/preparer-sa-location', label: 'Bien préparer sa location', summary: 'Documents, état des lieux, chargement, conduite : la liste à suivre du départ au retour.' },
] as const;
