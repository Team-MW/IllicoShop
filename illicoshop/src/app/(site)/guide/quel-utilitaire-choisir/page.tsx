import Link from 'next/link';
import { GuidePage } from '@/components/GuidePage';
import { pageMeta } from '@/lib/seo';

const PATH = '/guide/quel-utilitaire-choisir';
const TITLE = 'Quel utilitaire choisir ?';
const INTRO = 'Trop petit, vous multipliez les allers-retours ; trop grand, vous payez et conduisez plus que nécessaire. Voici les repères pour choisir le bon véhicule du premier coup.';

export const metadata = pageMeta({ title: 'Quel utilitaire choisir ? Volumes et véhicules', description: 'Fourgon, camion caisse, hayon : comment choisir son utilitaire de location selon le volume à transporter, le poids des objets et son permis.', path: PATH });

export default function Page() {
  return (
    <GuidePage path={PATH} title={TITLE} intro={INTRO}>
      <h2>Commencez par estimer le volume</h2>
      <p>
        Le volume utile d’un utilitaire s’exprime en mètres cubes (m³). Pour l’estimer, faites le tour de ce que vous transportez : un carton standard occupe environ 0,1 m³, un lave-linge environ 0,5 m³, un canapé trois places entre 1,5 et
        2 m³, une armoire environ 1,5 m³. Additionnez, puis ajoutez une marge : dans la pratique, on ne remplit jamais un véhicule à 100 %.
      </p>
      <table>
        <thead>
          <tr>
            <th>Ce que vous transportez</th>
            <th>Volume indicatif</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Quelques meubles, un achat en magasin</td>
            <td>moins de 6 m³</td>
          </tr>
          <tr>
            <td>Chambre ou studio</td>
            <td>6 à 10 m³</td>
          </tr>
          <tr>
            <td>Deux-pièces</td>
            <td>10 à 15 m³</td>
          </tr>
          <tr>
            <td>Trois-pièces</td>
            <td>15 à 25 m³</td>
          </tr>
          <tr>
            <td>Maison</td>
            <td>30 m³ et plus</td>
          </tr>
        </tbody>
      </table>
      <p>Ces chiffres sont des ordres de grandeur : deux logements de même surface peuvent contenir des volumes très différents.</p>

      <h2>Les grandes familles d’utilitaires</h2>
      <h3>Le fourgon</h3>
      <p>
        Carrosserie fermée d’un seul tenant, porte latérale coulissante et portes arrière : c’est le véhicule à tout faire. Selon sa longueur et sa hauteur, un fourgon offre d’environ 8 à 17 m³. Voir la{' '}
        <Link href="/location-fourgon-toulouse">location de fourgon</Link>.
      </p>
      <h3>Le camion caisse avec hayon</h3>
      <p>
        Une caisse rectangulaire, plus haute et plus large, posée sur un châssis, avec une plateforme élévatrice à l’arrière. C’est le véhicule du déménagement : volume généreux, parois droites, et aucun effort pour charger les objets lourds.
        Voir la <Link href="/location-camion-hayon-toulouse">location de camion avec hayon</Link>.
      </p>
      <h3>Le camion porteur</h3>
      <p>
        Au-delà de 3,5 tonnes, on entre dans la catégorie des poids lourds : très grande capacité, mais permis C1 ou C obligatoire. Voir la <Link href="/location-camion-toulouse">location de camion poids lourd</Link>.
      </p>

      <h2>Le poids compte autant que le volume</h2>
      <p>
        Chaque véhicule a une <strong>charge utile</strong> : le poids maximal qu’il peut transporter, passagers compris. Des cartons de livres, du carrelage ou des sacs de ciment pèsent très vite plusieurs centaines de kilos sans remplir le
        véhicule. Dépasser la charge utile est interdit et dangereux : en cas de chargement dense, préférez deux trajets.
      </p>

      <h2>Trois questions pour trancher</h2>
      <ul>
        <li><strong>Y a-t-il des objets lourds ?</strong> Si oui, le hayon élévateur vous épargnera bien des efforts.</li>
        <li><strong>Quel permis avez-vous ?</strong> Avec le permis B, restez sur un véhicule de 3,5 tonnes au maximum. Détails dans <Link href="/guide/permis-utilitaire">notre guide sur le permis</Link>.</li>
        <li><strong>Où allez-vous stationner ?</strong> En centre-ville ou dans une rue étroite, un fourgon se gare plus facilement qu’un camion caisse.</li>
      </ul>
    </GuidePage>
  );
}
