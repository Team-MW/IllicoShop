import Link from 'next/link';
import { GuidePage } from '@/components/GuidePage';
import { pageMeta } from '@/lib/seo';

const PATH = '/guide/caution-location-utilitaire';
const TITLE = 'Caution d’une location d’utilitaire : comment ça marche ?';
const INTRO = 'La caution inquiète souvent, à tort : il ne s’agit pas d’un paiement, mais d’une simple garantie. Explications sur l’empreinte bancaire et son déroulement.';

export const metadata = pageMeta({ title: 'Caution d’une location d’utilitaire : l’empreinte bancaire expliquée', description: 'Comment fonctionne la caution d’une location de véhicule : empreinte bancaire non débitée, moment du dépôt, libération au retour, cas d’encaissement.', path: PATH });

export default function Page() {
  return (
    <GuidePage path={PATH} title={TITLE} intro={INTRO}>
      <h2>Une garantie, pas un paiement</h2>
      <p>
        La caution, ou dépôt de garantie, couvre le loueur en cas de dommage au véhicule ou de somme restant due à la fin de la location. Elle est <strong>distincte du prix de la location</strong> : sur notre site, elle est toujours affichée à
        part, et elle n’entre jamais dans le total à payer.
      </p>

      <h2>L’empreinte bancaire</h2>
      <p>
        Chez IllicoShop, la caution prend la forme d’une <strong>empreinte bancaire</strong>, aussi appelée pré-autorisation. Concrètement, votre banque réserve le montant de la caution sur votre carte, sans le prélever : la somme n’est plus
        disponible pour vos autres dépenses, mais elle ne quitte pas votre compte.
      </p>
      <ul>
        <li>Vous saisissez votre carte sur la page sécurisée de notre prestataire de paiement, ou sur le terminal de l’agence.</li>
        <li>Le site ne voit et ne conserve ni le numéro complet de votre carte, ni son cryptogramme.</li>
        <li>Vérifiez que le plafond de votre carte permet de bloquer le montant de la caution en plus de vos dépenses courantes.</li>
      </ul>

      <h2>Quand la caution est-elle déposée ?</h2>
      <p>
        Une empreinte bancaire a une durée de validité limitée. C’est pourquoi elle n’est pas demandée au moment de la réservation, mais <strong>peu de temps avant le départ</strong>. Votre lien de suivi vous indique à partir de quand vous
        pouvez la déposer en ligne ; vous pouvez aussi le faire sur place, à la remise des clés.
      </p>

      <h2>Quand est-elle libérée ?</h2>
      <p>
        Au retour du véhicule, l’agence constate son état, son kilométrage et son niveau de carburant. S’il n’y a ni dommage ni somme restant due, <strong>l’empreinte est libérée</strong> : la somme redevient disponible sur votre carte, dans un
        délai qui dépend de votre banque.
      </p>

      <h2>Dans quels cas est-elle encaissée ?</h2>
      <p>
        La caution peut être encaissée, en tout ou partie, en cas de dommage constaté, d’équipement manquant ou de somme restant due. Seul le montant justifié est prélevé ; le reste de l’empreinte est relâché. Les conditions précises figurent
        dans le contrat de location remis par l’agence.
      </p>

      <h2>Quel est le montant de la caution ?</h2>
      <p>
        Il dépend du véhicule et figure sur sa fiche. Lorsqu’il est affiché « à confirmer », l’agence vous le communique avant le départ. Pour bien préparer votre venue, consultez aussi{' '}
        <Link href="/guide/preparer-sa-location">Bien préparer sa location</Link> et nos <Link href="/faq">questions fréquentes</Link>.
      </p>
    </GuidePage>
  );
}
