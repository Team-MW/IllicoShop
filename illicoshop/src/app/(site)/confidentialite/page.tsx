import type { Metadata } from 'next';
import { pageMeta } from '@/lib/seo';
import { OrConfirm } from '@/components/Badge';
import { LegalPage } from '@/components/LegalPage';
import { getStore } from '@/lib/db';

// Modèle non encore validé : la page reste consultable, mais n'est pas proposée aux moteurs de recherche.
export const metadata: Metadata = pageMeta({ title: 'Politique de confidentialité', description: 'Politique de confidentialité du site IllicoShop, location de véhicules utilitaires à Toulouse.', path: '/confidentialite', index: false });

export default async function PrivacyPage() {
  const a = (await getStore().read()).settings.agency;
  return (
    <LegalPage title="Politique de confidentialité">
      <h2>Données collectées</h2>
      <ul>
        <li>Réservation : nom, e-mail, téléphone, numéro de permis, dates et véhicule loués.</li>
        <li>Demande « avec chauffeur » : nom, e-mail, téléphone et description du besoin.</li>
        <li>Paiement : uniquement les références de transaction fournies par le prestataire de paiement et, pour un paiement à l’agence, la référence du ticket et les quatre derniers chiffres de la carte.</li>
      </ul>
      <h2>Suggestions d’adresse</h2>
      <p>Lorsqu’une adresse ou une commune est saisie, le texte tapé est envoyé à la Base Adresse Nationale (Géoplateforme de l’IGN, service public) pour proposer des suggestions. Aucune autre donnée n’y est transmise.</p>
      <h2>Ce que nous ne collectons jamais</h2>
      <p>Le numéro complet de votre carte bancaire, son cryptogramme et toute photo de carte. La saisie de la carte se fait exclusivement sur la page sécurisée du prestataire de paiement (Stripe).</p>
      <h2>Utilisation</h2>
      <p>Vos données servent à gérer votre réservation, votre paiement, votre caution et la relation avec l’agence. Elles ne sont ni vendues ni utilisées à des fins publicitaires.</p>
      <h2>Cookies</h2>
      <p>Le site public ne dépose aucun cookie de suivi ni de publicité. Un cookie de session, strictement nécessaire, est utilisé uniquement pour l’espace réservé à l’agence.</p>
      <h2>Durée de conservation</h2>
      <p>Les durées de conservation sont à confirmer par l’agence, dans le respect des obligations légales et comptables.</p>
      <h2>Vos droits</h2>
      <p>
        Vous disposez d’un droit d’accès, de rectification, d’effacement et d’opposition. Pour l’exercer, contactez l’agence — e-mail : <OrConfirm value={a.email} /> ; adresse : {a.address}, {a.zip} {a.city}. Vous pouvez aussi saisir la CNIL.
      </p>
    </LegalPage>
  );
}
