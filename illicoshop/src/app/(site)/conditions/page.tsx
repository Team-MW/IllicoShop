import type { Metadata } from 'next';
import Link from 'next/link';
import { pageMeta } from '@/lib/seo';
import { OrConfirm } from '@/components/Badge';
import { LegalPage } from '@/components/LegalPage';
import { getStore } from '@/lib/db';
import { HOLD_MS } from '@/lib/services';

export const metadata: Metadata = pageMeta({
  title: 'Conditions générales de vente et de location',
  description: 'Conditions générales de vente et de location IllicoShop : réservation, paiement, caution, annulation, retard, assurance et responsabilité pour la location d’utilitaires à Toulouse.',
  path: '/conditions',
  index: false,
});

/** Date de la dernière modification du texte ci-dessous : à mettre à jour à chaque changement. */
const VERSION = '1er décembre 2026';

const SECTIONS = [
  'Objet et champ d’application',
  'Le loueur',
  'Conducteur et documents à présenter',
  'Réservation',
  'Prix',
  'Paiement',
  'Absence de droit de rétractation',
  'Annulation, modification et prolongation',
  'Caution',
  'Remise et restitution du véhicule',
  'Utilisation du véhicule',
  'Kilométrage et carburant',
  'Assurance et responsabilité',
  'Accident, vol et panne',
  'Amendes, péages et infractions',
  'Données personnelles',
  'Réclamations et médiation',
  'Droit applicable',
] as const;

export default async function ConditionsPage() {
  const s = (await getStore().read()).settings;
  const a = s.agency;
  const holdMinutes = Math.round(HOLD_MS / 60_000);
  let n = 0;
  const H = () => {
    const i = n++;
    return (
      <h2 id={`article-${i + 1}`}>
        Article {i + 1} — {SECTIONS[i]}
      </h2>
    );
  };
  return (
    <LegalPage title="Conditions générales de vente et de location" draft={false} lead={<>Version en vigueur au {VERSION}.</>}>
      <nav aria-label="Sommaire" className="card mb-8 p-5">
        <p className="mb-2 text-sm font-bold">Sommaire</p>
        <ol className="grid list-decimal gap-x-8 gap-y-1 pl-5 text-sm sm:grid-cols-2">
          {SECTIONS.map((t, i) => (
            <li key={t}>
              <a href={`#article-${i + 1}`}>{t}</a>
            </li>
          ))}
        </ol>
      </nav>

      <H />
      <p>
        Les présentes conditions générales s’appliquent à toute location de véhicule utilitaire conclue avec {a.name}, que la réservation soit faite sur ce site ou directement à l’agence. Elles sont complétées par le contrat de location signé au départ, qui précise le véhicule remis, son état, les dates et heures, le prix et la caution. En cas de contradiction, le contrat de location signé l’emporte.
      </p>
      <p>Le client reconnaît en avoir pris connaissance et les accepter en cochant la case prévue à cet effet avant de payer sa réservation. La version applicable est celle en vigueur à la date de la réservation.</p>

      <H />
      <ul>
        <li>Nom commercial : {a.name}</li>
        <li>
          Raison sociale : <OrConfirm value={a.legalName} />
        </li>
        <li>
          Adresse de l’agence : {a.address}, {a.zip} {a.city}
        </li>
        <li>
          SIRET : <OrConfirm value={a.siret} />
        </li>
        <li>
          Téléphone : <OrConfirm value={a.phone} /> — e-mail : <OrConfirm value={a.email} />
        </li>
      </ul>
      <p>Dans la suite du texte, « l’agence » ou « le loueur » désigne {a.name}, et « le client » ou « le locataire » la personne qui réserve et signe le contrat de location.</p>

      <H />
      <p>Le véhicule ne peut être conduit que par le locataire et par les conducteurs supplémentaires déclarés à l’agence et inscrits au contrat. Chaque conducteur présente au départ, en original :</p>
      <ul>
        <li>un permis de conduire en cours de validité, correspondant à la catégorie du véhicule — permis B pour les utilitaires jusqu’à 3,5 tonnes, permis C ou C1 selon le poids pour les camions porteurs (le permis exigé est indiqué sur la fiche de chaque véhicule) ;</li>
        <li>une pièce d’identité en cours de validité (carte nationale d’identité ou passeport).</li>
      </ul>
      <p>Un justificatif de domicile de moins de trois mois peut être demandé. L’agence peut exiger un âge minimum et une ancienneté de permis, communiqués avant la réservation sur simple demande. À défaut de présenter les documents demandés, le véhicule n’est pas remis et les conditions d’annulation de l’article 8 s’appliquent.</p>

      <H />
      <p>La réservation en ligne se déroule ainsi :</p>
      <ul>
        <li>le client choisit un véhicule, ses dates et heures de départ et de retour, puis vérifie le prix total affiché avant de valider ;</li>
        <li>
          il règle en ligne le montant demandé (voir l’article 6). Le véhicule lui est réservé pendant {holdMinutes} minutes, le temps de payer ; passé ce délai sans paiement, la demande est annulée automatiquement et le créneau est remis en location ;
        </li>
        <li>dès le paiement reçu, le client obtient un numéro de réservation et un lien de suivi personnel, à conserver ;</li>
        <li>l’agence valide ensuite la réservation. Si elle ne peut pas l’honorer (véhicule indisponible ou immobilisé, dossier incomplet), elle en informe le client et lui rembourse intégralement les sommes versées, sans autre indemnité.</li>
      </ul>
      <p>Les photos illustrent un type de véhicule. En cas d’indisponibilité du véhicule réservé, l’agence peut proposer un véhicule de catégorie équivalente ou supérieure, sans supplément ; le client est libre de le refuser et d’être remboursé intégralement.</p>

      <H />
      <p>
        Les prix sont indiqués en euros{s.pricesIncludeVat === false ? ', hors taxes' : ', toutes taxes comprises'}. Le prix de la location est celui affiché au moment de la réservation : il reste acquis au client même si les tarifs changent ensuite.
      </p>
      <ul>
        <li>La location se compte par tranche de 24 heures à partir de l’heure de départ. Toute tranche commencée est due, avec un minimum d’une journée.</li>
        <li>Le prix comprend la mise à disposition du véhicule pour la durée réservée et, le cas échéant, le kilométrage inclus indiqué sur la fiche du véhicule.</li>
        <li>Il ne comprend pas le carburant, les péages, le stationnement, les amendes, les kilomètres supplémentaires ni les options, qui sont détaillées et chiffrées avant la validation lorsqu’elles sont choisies.</li>
      </ul>

      <H />
      <p>
        {s.paymentMode === 'acompte'
          ? `Un acompte de ${s.advancePercent} % du prix total est réglé en ligne pour réserver. Le solde est réglé au plus tard à la remise des clés.`
          : 'La totalité du prix de la location est réglée en ligne pour réserver.'}{' '}
        Aucune réservation en ligne n’est enregistrée sans paiement.
      </p>
      <ul>
        <li>Le paiement en ligne se fait par carte bancaire, sur la page sécurisée du prestataire de paiement Stripe. {a.name} n’a jamais accès au numéro complet de la carte ni à son cryptogramme, et ne les conserve pas.</li>
        <li>À l’agence, le règlement peut se faire par carte bancaire, en espèces dans la limite légale, par chèque ou par virement, selon les moyens acceptés par l’agence.</li>
        <li>La totalité du prix doit être réglée avant la remise des clés. Les sommes dues à la restitution (jours ou kilomètres supplémentaires, carburant manquant) sont réglées le jour du retour.</li>
      </ul>
      <p>Pour un client professionnel, tout retard de paiement entraîne de plein droit des pénalités calculées au taux de trois fois l’intérêt légal, ainsi qu’une indemnité forfaitaire de 40 € pour frais de recouvrement.</p>

      <H />
      <p>
        Conformément à l’article L. 221-28, 12° du Code de la consommation, le droit de rétractation de quatorze jours ne s’applique pas aux prestations de location de véhicules fournies à une date ou pour une période déterminée. La réservation est donc ferme dès le paiement, sous réserve des possibilités d’annulation prévues à l’article 8.
      </p>

      <H />
      <p>Le client peut annuler sa réservation en contactant l’agence, en indiquant son numéro de réservation. Le remboursement est effectué sur le moyen de paiement utilisé, dans un délai de quatorze jours :</p>
      <ul>
        <li>annulation plus de 48 heures avant l’heure de départ prévue : remboursement intégral ;</li>
        <li>annulation dans les 48 heures précédant le départ : une journée de location est conservée par l’agence, le reste est remboursé ;</li>
        <li>absence au départ sans avoir prévenu, ou impossibilité de remettre le véhicule faute des documents exigés à l’article 3 : aucune somme n’est remboursée.</li>
      </ul>
      <p>Toute modification de dates ou de véhicule est soumise à l’accord de l’agence et à la disponibilité des véhicules ; elle se fait au tarif en vigueur le jour de la modification.</p>
      <p>
        <strong>Prolongation.</strong> Le client qui souhaite garder le véhicule plus longtemps doit en faire la demande avant l’heure de retour prévue, depuis son lien de suivi ou auprès de l’agence. La prolongation n’est acquise que si le véhicule est disponible et une fois les journées supplémentaires réglées, au tarif journalier de sa réservation.
      </p>
      <p>
        <strong>Retard.</strong> Le véhicule doit être rendu à la date et à l’heure prévues au contrat. Tout dépassement non autorisé fait courir une nouvelle tranche de 24 heures, facturée au tarif journalier du contrat, sans préjudice des dommages causés à l’agence si le véhicule était réservé par un autre client. Un véhicule non restitué sans nouvelles du locataire peut faire l’objet d’un dépôt de plainte.
      </p>
      <p>
        <strong>Retour anticipé.</strong> La restitution du véhicule avant la date prévue ne donne pas lieu à remboursement.
      </p>

      <H />
      <p>Une caution est demandée pour chaque location. Son montant est indiqué sur la fiche du véhicule ou communiqué par l’agence avant le départ ; elle est toujours distincte du prix de la location.</p>
      <ul>
        <li>
          Elle prend la forme d’une empreinte de carte bancaire (autorisation non débitée), réalisée en ligne depuis le lien de suivi à partir de {s.depositAuthLeadDays} jour{s.depositAuthLeadDays > 1 ? 's' : ''} avant le départ, ou à l’agence le jour du départ. La carte doit être au nom du locataire.
        </li>
        <li>Aucun véhicule n’est remis sans caution valide.</li>
        <li>Si le véhicule est rendu dans l’état constaté au départ, à l’heure, avec ses clés, ses documents et ses équipements, et qu’aucune somme ne reste due, la caution est libérée sans être débitée. Le délai d’apparition sur le compte dépend ensuite de la banque du client.</li>
        <li>Dans le cas contraire, l’agence peut encaisser tout ou partie de la caution, à hauteur des sommes réellement dues et justifiées : dommages dans la limite de la franchise, carburant manquant, kilomètres ou jours supplémentaires, nettoyage, équipements manquants, amendes. Le client en est informé et reçoit les justificatifs sur demande.</li>
      </ul>
      <p>La caution ne limite pas la responsabilité du locataire : les sommes dues qui la dépassent restent exigibles, dans les limites prévues à l’article 13.</p>

      <H />
      <p>
        Le véhicule est remis et restitué à l’agence, {a.address}, {a.zip} {a.city}, aux horaires d’ouverture, sauf accord écrit différent.
      </p>
      <ul>
        <li>Un état des lieux contradictoire est établi au départ et au retour : kilométrage, niveau de carburant, état extérieur et intérieur. Le client signale avant de partir tout défaut qui n’y figurerait pas ; à défaut, le véhicule est réputé conforme à l’état des lieux de départ.</li>
        <li>Le véhicule est rendu propre, vide, avec ses clés, ses documents de bord et tous ses équipements.</li>
        <li>Le locataire reste responsable du véhicule jusqu’à la remise des clés en main propre à un représentant de l’agence. Un véhicule déposé en dehors des horaires d’ouverture reste sous sa garde jusqu’à sa prise en charge par l’agence.</li>
        <li>Si le client n’assiste pas à l’état des lieux de retour, celui établi par l’agence fait foi, photographies à l’appui.</li>
      </ul>

      <H />
      <p>Le locataire utilise le véhicule raisonnablement, dans le respect du Code de la route et de la destination du véhicule. Il est notamment interdit :</p>
      <ul>
        <li>de laisser conduire une personne non inscrite au contrat ;</li>
        <li>de sous-louer le véhicule ou de transporter des personnes ou des marchandises à titre onéreux ;</li>
        <li>de dépasser la charge utile indiquée sur la carte grise, ou de transporter des matières dangereuses, inflammables ou illicites ;</li>
        <li>de conduire sous l’emprise de l’alcool, de stupéfiants ou de médicaments altérant la vigilance ;</li>
        <li>de tracter ou pousser un autre véhicule, de participer à des compétitions ou de circuler hors des voies carrossables ;</li>
        <li>de sortir du territoire de la France métropolitaine sans l’accord écrit préalable de l’agence ;</li>
        <li>de fumer dans le véhicule ou d’en modifier un élément.</li>
      </ul>
      <p>
        Le locataire tient compte du gabarit du véhicule : hauteur, largeur, longueur et poids. Il vérifie régulièrement les niveaux et la pression des pneus lors d’une location de longue durée, ferme le véhicule à clé et ne laisse jamais les clés ni les documents à l’intérieur. Tout voyant d’alerte impose l’arrêt du véhicule et un appel à l’agence.
      </p>

      <H />
      <ul>
        <li>Lorsque la location comprend un kilométrage inclus, celui-ci et le prix du kilomètre supplémentaire sont indiqués sur la fiche du véhicule et repris au contrat. Les kilomètres parcourus au-delà sont facturés au retour, d’après le compteur.</li>
        <li>Le carburant est à la charge du locataire. Le véhicule est rendu avec le niveau de carburant constaté au départ ; à défaut, le carburant manquant est facturé, avec les éventuels frais de remise à niveau prévus au contrat.</li>
        <li>Une erreur de carburant ou l’absence d’AdBlue lorsque le véhicule en nécessite relève de la responsabilité du locataire, qui supporte les frais de remise en état.</li>
      </ul>

      <H />
      <p>Le véhicule est couvert par une assurance de responsabilité civile, obligatoire, qui garantit les dommages causés aux tiers. Les autres garanties éventuelles (dommages au véhicule, vol, incendie, bris de glace, assistance), le montant de la franchise restant à la charge du locataire et les exclusions figurent au contrat de location remis au départ, et sont communiqués avant la réservation sur simple demande.</p>
      <p>Le locataire est responsable du véhicule dont il a la garde. En cas de dommage ou de vol, il supporte le coût des réparations ou la valeur du véhicule dans la limite de la franchise prévue au contrat. Cette limite ne s’applique pas, et le locataire répond de l’intégralité du préjudice, dans les cas suivants :</p>
      <ul>
        <li>conducteur non autorisé, sans permis valable, ou conduite sous l’emprise de l’alcool ou de stupéfiants ;</li>
        <li>dommage intentionnel, fausse déclaration ou utilisation interdite par l’article 11 ;</li>
        <li>dommages aux parties hautes ou basses du véhicule dus à une mauvaise appréciation de son gabarit (pont, porche, parking, branche, trottoir), lorsqu’ils sont exclus de la garantie souscrite ;</li>
        <li>vol du véhicule avec ses clés, ou clés non restituées ;</li>
        <li>absence de déclaration de l’accident ou du vol dans les délais de l’article 14.</li>
      </ul>
      <p>Les marchandises et effets personnels transportés ne sont pas assurés par l’agence : il appartient au locataire de les assurer s’il le souhaite. L’agence n’est pas responsable des objets laissés dans le véhicule.</p>
      <p>La responsabilité de l’agence ne peut être engagée en cas de retard ou d’inexécution dus à un cas de force majeure. Rien dans les présentes conditions ne prive le client consommateur des droits que la loi lui reconnaît.</p>

      <H />
      <ul>
        <li>
          <strong>Accident.</strong> Le locataire prévient l’agence sans délai, remplit un constat amiable avec tout tiers impliqué, même en l’absence de dégât apparent, et le remet à l’agence dans les cinq jours ouvrés. Il ne reconnaît aucune responsabilité au nom de l’agence.
        </li>
        <li>
          <strong>Vol ou tentative de vol.</strong> Le locataire dépose plainte dans les deux jours ouvrés et remet à l’agence le récépissé, les clés et les documents du véhicule.
        </li>
        <li>
          <strong>Panne.</strong> Le locataire arrête le véhicule, prévient l’agence et suit ses instructions. Aucune réparation n’est engagée sans son accord écrit. Si la panne ne résulte pas d’une faute du locataire, l’agence remplace le véhicule dans la mesure de ses disponibilités ou rembourse les journées non utilisées.
        </li>
      </ul>

      <H />
      <p>
        Le locataire est responsable des infractions commises pendant la durée de la location. Il règle les péages, les frais de stationnement et les amendes. Conformément au Code de la route, l’agence communique l’identité du locataire aux autorités qui le demandent ; les frais de traitement éventuels prévus au contrat peuvent alors lui être facturés.
      </p>

      <H />
      <p>
        Les données recueillies servent à gérer la réservation, le contrat, le paiement et la caution. Elles sont traitées conformément à notre <Link href="/confidentialite">politique de confidentialité</Link>, qui détaille les droits du client et la façon de les exercer.
      </p>

      <H />
      <p>
        Toute réclamation est adressée à l’agence, par écrit, en indiquant le numéro de réservation : {a.address}, {a.zip} {a.city} — e-mail : <OrConfirm value={a.email} />. L’agence s’engage à y répondre dans les meilleurs délais.
      </p>
      <p>
        Conformément aux articles L. 612-1 et suivants du Code de la consommation, le client consommateur qui n’a pas obtenu satisfaction dans les deux mois suivant sa réclamation écrite peut recourir gratuitement à un médiateur de la consommation. Médiateur compétent : <OrConfirm value={a.mediator} />.
      </p>

      <H />
      <p>Les présentes conditions sont soumises au droit français. À défaut d’accord amiable, le litige est porté devant les tribunaux compétents selon les règles de droit commun ; le client consommateur peut saisir, à son choix, la juridiction du lieu où il demeurait au moment de la conclusion du contrat ou de la survenance du fait dommageable. Entre professionnels, les tribunaux du ressort du siège de l’agence sont seuls compétents.</p>
      <p>Si l’une des clauses était déclarée nulle, les autres resteraient applicables.</p>
    </LegalPage>
  );
}
