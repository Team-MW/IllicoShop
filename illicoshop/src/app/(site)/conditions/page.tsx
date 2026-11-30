import type { Metadata } from 'next';
import { pageMeta } from '@/lib/seo';
import { LegalPage } from '@/components/LegalPage';
import { getStore } from '@/lib/db';

// Modèle non encore validé : la page reste consultable, mais n'est pas proposée aux moteurs de recherche.
export const metadata: Metadata = pageMeta({ title: 'Conditions de location', description: 'Conditions de location du site IllicoShop, location de véhicules utilitaires à Colomiers.', path: '/conditions', index: false });

export default async function ConditionsPage() {
  const s = (await getStore().read()).settings;
  return (
    <LegalPage title="Conditions de location">
      <h2>1. Objet</h2>
      <p>Les présentes conditions encadrent la location de véhicules utilitaires et de remorques proposée par {s.agency.name}, au départ de l’agence située {s.agency.address}, {s.agency.zip} {s.agency.city}.</p>
      <h2>2. Réservation</h2>
      <p>La demande de réservation en ligne est soumise à la validation de l’agence. Elle bloque le véhicule sur la période choisie dès son envoi. Le prix est celui affiché au moment de la demande ; il n’est pas modifié par une évolution ultérieure des tarifs.</p>
      <h2>3. Conducteur et documents</h2>
      <p>Le conducteur présente, au départ, son permis de conduire original en cours de validité et une pièce d’identité. Les conditions d’âge et d’ancienneté du permis sont à confirmer par l’agence.</p>
      <h2>4. Prix et paiement</h2>
      <p>Chaque tranche de 24 heures commencée est due, avec un minimum d’un jour. Le paiement s’effectue en ligne sur une page sécurisée du prestataire de paiement, ou par carte à l’agence. La totalité du prix doit être réglée avant la remise des clés.</p>
      <h2>5. Caution</h2>
      <p>Une caution est demandée sous forme d’empreinte bancaire, non débitée. Son montant est indiqué avant le départ. Elle peut être encaissée, en tout ou partie, en cas de dommage, de manquant ou de frais restant dus, et elle est libérée dans le cas contraire.</p>
      <h2>6. Kilométrage et carburant</h2>
      <p>Le kilométrage inclus et le prix du kilomètre supplémentaire, lorsqu’ils s’appliquent, sont indiqués sur la fiche du véhicule. Le véhicule est rendu avec le niveau de carburant constaté au départ. Modalités à confirmer par l’agence.</p>
      <h2>7. Annulation et retard</h2>
      <p>Les conditions d’annulation, de modification et de retard sont à confirmer par l’agence.</p>
      <h2>8. Assurance et responsabilité</h2>
      <p>Les garanties d’assurance, les franchises et les exclusions sont à confirmer par l’agence.</p>
    </LegalPage>
  );
}
