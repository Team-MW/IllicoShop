import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = { title: 'Questions fréquentes', description: 'Réservation, paiement, caution, annulation : les réponses aux questions les plus courantes.' };

const FAQ: [string, string][] = [
  ['Comment réserver un utilitaire ?', 'Choisissez vos dates, sélectionnez un véhicule disponible, puis indiquez vos coordonnées. Votre demande est transmise à l’agence, qui la valide. Vous recevez un lien de suivi personnel dès l’envoi.'],
  ['Comment le prix est-il calculé ?', 'Le prix par jour est multiplié par le nombre de jours : chaque tranche de 24 heures commencée compte pour un jour. Les options choisies s’ajoutent. Le total affiché avant de réserver est celui que vous payez.'],
  ['Le prix peut-il changer après ma réservation ?', 'Non. Le prix est figé au moment où vous réservez : une modification ultérieure des tarifs ne s’applique pas à votre réservation.'],
  ['Comment payer ?', 'Depuis votre lien de suivi, sur une page de paiement sécurisée de notre prestataire. Selon le réglage de l’agence, vous payez la totalité ou un acompte. Le paiement par carte à l’agence est aussi possible.'],
  ['Mes données de carte sont-elles conservées ?', 'Non. Vous saisissez votre carte directement chez le prestataire de paiement. L’agence ne voit et ne conserve ni le numéro complet ni le cryptogramme, et ne vous demandera jamais de photo de votre carte.'],
  ['Comment fonctionne la caution ?', 'C’est une empreinte bancaire : la somme est bloquée sur votre carte sans être débitée. Elle est libérée au retour du véhicule en l’absence de dommage. Comme une empreinte a une durée de validité limitée, elle se dépose peu de temps avant le départ.'],
  ['Quel est le montant de la caution ?', 'Il est indiqué sur la fiche du véhicule. S’il est affiché « à confirmer », l’agence vous le précise avant le départ.'],
  ['Quels documents présenter au départ ?', 'Votre permis de conduire original en cours de validité, une pièce d’identité et la carte bancaire utilisée pour la caution.'],
  ['J’ai perdu mon lien de suivi, que faire ?', 'Contactez l’agence : pour protéger votre dossier, il n’est pas possible de le retrouver avec un simple numéro de réservation.'],
  ['Puis-je louer avec un chauffeur ?', 'Oui, sur demande. Remplissez le formulaire « Avec chauffeur » : l’agence vous répond avec une proposition adaptée.'],
];

export default function FaqPage() {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: FAQ.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
  };
  return (
    <div className="container-page max-w-3xl pt-12">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
      <p className="eyebrow">Aide</p>
      <h1 className="mt-2 text-4xl font-extrabold">Questions fréquentes</h1>
      <div className="mt-8 space-y-3">
        {FAQ.map(([q, a]) => (
          <details key={q} className="card group px-6 py-4 open:pb-5">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-bold [&::-webkit-details-marker]:hidden">
              {q}
              <span className="text-2xl leading-none font-normal text-muted transition group-open:rotate-45" aria-hidden="true">
                +
              </span>
            </summary>
            <p className="mt-3 text-sm leading-relaxed text-ink/80">{a}</p>
          </details>
        ))}
      </div>
      <p className="mt-10 text-sm text-muted">
        Une autre question ?{' '}
        <Link href="/agence" className="font-semibold text-ink underline">
          Contactez l’agence
        </Link>
        .
      </p>
    </div>
  );
}
