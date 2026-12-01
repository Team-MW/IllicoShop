import Link from 'next/link';
import { GuidePage } from '@/components/GuidePage';
import { pageMeta } from '@/lib/seo';

const PATH = '/guide/permis-utilitaire';
const TITLE = 'Quel permis pour conduire un utilitaire ?';
const INTRO = 'Fourgon, camion caisse, poids lourd : le permis nécessaire dépend du poids du véhicule, pas de sa taille. Le point sur les règles en France.';

export const metadata = pageMeta({ title: 'Quel permis pour conduire un utilitaire ?', description: 'Permis B jusqu’à 3,5 tonnes, C1 jusqu’à 7,5 tonnes, C au-delà : quel permis faut-il pour louer et conduire un fourgon, un camion caisse ou un poids lourd ?', path: PATH });

export default function Page() {
  return (
    <GuidePage path={PATH} title={TITLE} intro={INTRO}>
      <h2>Le critère : le PTAC</h2>
      <p>
        Le permis exigé dépend du <strong>poids total autorisé en charge</strong> (PTAC) : le poids maximal du véhicule, chargement et passagers compris. Il figure sur le certificat d’immatriculation, à la rubrique F.2, et souvent sur une plaque
        dans l’habitacle ou la portière.
      </p>
      <table>
        <thead>
          <tr>
            <th>Permis</th>
            <th>Véhicules autorisés</th>
            <th>Exemples</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td><strong>B</strong></td>
            <td>PTAC jusqu’à 3,5 tonnes</td>
            <td>Fourgons, camions caisse de 3,5 t</td>
          </tr>
          <tr>
            <td><strong>C1</strong></td>
            <td>PTAC de plus de 3,5 t et jusqu’à 7,5 t</td>
            <td>Petits porteurs</td>
          </tr>
          <tr>
            <td><strong>C</strong></td>
            <td>PTAC de plus de 3,5 t, sans limite haute</td>
            <td>Camions porteurs</td>
          </tr>
        </tbody>
      </table>

      <h2>Avec le permis B</h2>
      <p>
        Le permis B suffit pour la plupart des utilitaires de location : fourgons et camions caisse dont le PTAC ne dépasse pas 3,5 tonnes. Attention, cette limite inclut le chargement : un véhicule de 3,5 tonnes qui pèse à vide plus de
        2 tonnes ne peut emporter qu’un peu plus d’une tonne. Voir nos <Link href="/location-fourgon-toulouse">fourgons</Link> et notre <Link href="/location-camion-hayon-toulouse">camion avec hayon</Link>.
      </p>

      <h2>Au-delà de 3,5 tonnes</h2>
      <p>
        Dès que le PTAC dépasse 3,5 tonnes, le permis B ne suffit plus. Le permis C1 couvre les véhicules jusqu’à 7,5 tonnes, le permis C tous les poids lourds porteurs. Ces permis sont soumis à un contrôle médical périodique. Les conducteurs
        qui transportent des marchandises à titre professionnel sont en outre soumis à des obligations de formation spécifiques. Voir nos <Link href="/location-camion-toulouse">camions porteurs</Link>.
      </p>

      <h2>Et pour tracter une remorque ?</h2>
      <ul>
        <li>Le permis B permet de tracter une remorque dont le PTAC ne dépasse pas 750 kg.</li>
        <li>Il permet aussi une remorque plus lourde, tant que la somme des PTAC du véhicule et de la remorque ne dépasse pas 3,5 tonnes.</li>
        <li>Entre 3,5 et 4,25 tonnes au total, une formation complémentaire (mention B96) est nécessaire ; au-delà, il faut le permis BE.</li>
      </ul>

      <h2>À la location</h2>
      <p>
        Le permis requis est indiqué sur la fiche de chaque véhicule. Le jour du départ, présentez votre <strong>permis original en cours de validité</strong> et une pièce d’identité : sans eux, le véhicule ne peut pas vous être remis. Les
        conditions d’âge et d’ancienneté du permis sont précisées par l’agence.
      </p>
      <p>Ce guide résume les règles générales ; en cas de doute sur votre situation, référez-vous aux informations officielles de la Sécurité routière ou demandez à l’agence.</p>
    </GuidePage>
  );
}
