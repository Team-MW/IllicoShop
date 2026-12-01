import type { Metadata } from 'next';
import { pageMeta } from '@/lib/seo';
import Link from 'next/link';

export const metadata: Metadata = pageMeta({
  title: 'FAQ : location d’utilitaire à Toulouse',
  description: 'Prix, paiement, caution, permis, documents : toutes les réponses sur la location d’un utilitaire à Toulouse chez IllicoShop, avant de réserver en ligne.',
  path: '/faq',
});

const FAQ: [string, string][] = [
  ['Où louer un utilitaire à Toulouse ?', 'Chez IllicoShop : l’agence se trouve dans l’ouest de l’agglomération toulousaine. Vous choisissez vos dates en ligne, vous voyez les véhicules disponibles et leur prix total, puis vous récupérez votre utilitaire à l’agence.'],
  ['Comment réserver un utilitaire ?', 'Choisissez vos dates, sélectionnez un véhicule disponible, puis indiquez vos coordonnées. Votre demande est transmise à l’agence, qui la valide. Vous recevez un lien de suivi personnel dès l’envoi.'],
  ['Comment le prix est-il calculé ?', 'Le prix par jour est multiplié par le nombre de jours : chaque tranche de 24 heures commencée compte pour un jour. Les options choisies s’ajoutent. Le total affiché avant de réserver est celui que vous payez.'],
  ['Le prix peut-il changer après ma réservation ?', 'Non. Le prix est figé au moment où vous réservez : une modification ultérieure des tarifs ne s’applique pas à votre réservation.'],
  ['Comment payer ?', 'Depuis votre lien de suivi, sur une page de paiement sécurisée de notre prestataire. Selon le réglage de l’agence, vous payez la totalité ou un acompte. Le paiement par carte à l’agence est aussi possible.'],
  ['Mes données de carte sont-elles conservées ?', 'Non. Vous saisissez votre carte directement chez le prestataire de paiement. L’agence ne voit et ne conserve ni le numéro complet ni le cryptogramme, et ne vous demandera jamais de photo de votre carte.'],
  ['Comment fonctionne la caution ?', 'C’est une empreinte bancaire : la somme est bloquée sur votre carte sans être débitée. Elle est libérée au retour du véhicule en l’absence de dommage. Comme une empreinte a une durée de validité limitée, elle se dépose peu de temps avant le départ.'],
  ['Quel est le montant de la caution ?', 'Il est indiqué sur la fiche du véhicule. S’il est affiché « à confirmer », l’agence vous le précise avant le départ.'],
  ['Quels documents présenter au départ ?', 'Votre permis de conduire original en cours de validité, une pièce d’identité et la carte bancaire utilisée pour la caution.'],
  ['J’ai perdu mon lien de suivi, que faire ?', 'Contactez l’agence : pour protéger votre dossier, il n’est pas possible de le retrouver avec un simple numéro de réservation.'],
  ['Quel permis faut-il pour louer un utilitaire ?', 'Le permis B suffit pour les véhicules dont le poids total autorisé en charge ne dépasse pas 3,5 tonnes, ce qui couvre les fourgons et les camions caisse courants. Les camions porteurs demandent un permis C1 ou C. Le permis requis est indiqué sur chaque fiche.'],
  ['Quel utilitaire choisir pour un déménagement ?', 'À titre indicatif : un fourgon pour un studio ou un deux-pièces, un camion caisse avec hayon pour un logement plus grand ou des objets lourds. Notre guide « Quel utilitaire choisir ? » donne des repères de volume.'],
  ['Où se trouve l’agence ?', 'Dans l’ouest de l’agglomération de Toulouse, au 3 rue Émile Baudot (31770 Colomiers). Le retrait et le retour des véhicules se font à cette adresse.'],
  ['Que signifie « tarif sur demande » ?', 'Certains véhicules ne sont pas encore réservables en ligne. Contactez l’agence : elle vous indique leur tarif et leur disponibilité sur vos dates.'],
  ['Puis-je louer avec un chauffeur ?', 'Oui, sur demande. Appelez l’agence au numéro indiqué sur la page « Avec chauffeur » : elle vous propose un véhicule, un chauffeur et un prix.'],
];

export default function FaqPage() {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: FAQ.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
  };
  return (
    <div className="container-page max-w-3xl pt-8 sm:pt-12">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
      <p className="eyebrow">Aide</p>
      <h1 className="mt-2 text-3xl font-extrabold sm:text-4xl">Questions fréquentes sur la location d’utilitaire à Toulouse</h1>
      <div className="mt-8 space-y-3">
        {FAQ.map(([q, a]) => (
          <details key={q} className="card group overflow-hidden">
            <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 font-bold sm:px-6 [&::-webkit-details-marker]:hidden">
              {q}
              <span className="text-2xl leading-none font-normal text-muted transition group-open:rotate-45" aria-hidden="true">
                +
              </span>
            </summary>
            <p className="px-5 pb-5 text-sm leading-relaxed text-ink/80 sm:px-6">{a}</p>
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
