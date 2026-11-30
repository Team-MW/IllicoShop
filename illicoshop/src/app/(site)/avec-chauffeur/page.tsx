import type { Metadata } from 'next';
import { pageMeta } from '@/lib/seo';
import Link from 'next/link';
import { PageFaq, Prose, RelatedLinks } from '@/components/ContentPage';
import { DriverRequestForm } from '@/components/DriverRequestForm';
import { Breadcrumbs } from '@/components/Seo';
import { Icon } from '@/components/Icon';
import { todayParis } from '@/lib/period';

export const metadata: Metadata = pageMeta({
  title: 'Utilitaire avec chauffeur à Colomiers et Toulouse',
  description: 'Vous ne souhaitez pas conduire ? Demandez un utilitaire avec chauffeur au départ de Colomiers : décrivez votre trajet, l’agence vous répond avec une proposition.',
  path: '/avec-chauffeur',
});

export default function DriverPage() {
  return (
    <>
      <section className="on-dark bg-ink py-9 text-white sm:py-14">
        <div className="container-page max-w-4xl">
          <Breadcrumbs items={[{ label: 'Avec chauffeur' }]} dark />
          <p className="mt-5 text-xs font-bold tracking-[0.18em] text-lime uppercase sm:mt-8">On conduit pour vous</p>
          <h1 className="mt-2 text-3xl leading-tight font-extrabold sm:text-5xl">Utilitaire avec chauffeur, au départ de Colomiers</h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-white/70 sm:text-lg">Décrivez votre besoin : l’agence étudie votre demande et vous recontacte avec une proposition. Aucun prix n’est calculé automatiquement, et la demande ne vous engage pas.</p>
        </div>
      </section>
      <div className="container-page max-w-4xl pt-6 sm:pt-10">
        <div className="card p-5 sm:p-8">
          <DriverRequestForm minDate={todayParis()} />
        </div>
        <p className="mt-4 flex items-center gap-2 text-xs text-muted">
          <Icon name="lock" className="size-4" /> Vos coordonnées servent uniquement à vous répondre.
        </p>
      </div>
      <div className="mt-10">
        <Prose>
          <h2>Pour qui ?</h2>
          <p>La formule avec chauffeur s’adresse à celles et ceux qui ont quelque chose à transporter, mais qui ne peuvent pas ou ne souhaitent pas prendre le volant :</p>
          <ul>
            <li>vous n’avez pas le permis, ou pas celui qu’exige le véhicule nécessaire ;</li>
            <li>vous n’êtes pas à l’aise au volant d’un grand utilitaire ;</li>
            <li>vous préférez vous consacrer à votre déménagement, à votre chantier ou à votre événement plutôt qu’à la conduite ;</li>
            <li>vous êtes un professionnel et vous avez une livraison ponctuelle à organiser.</li>
          </ul>

          <h2>Comment ça se passe ?</h2>
          <ol>
            <li>Vous remplissez le formulaire ci-dessus : date souhaitée, lieu de départ, lieu d’arrivée et description de ce qu’il faut transporter.</li>
            <li>L’agence étudie votre demande : véhicule adapté, durée, faisabilité.</li>
            <li>Elle vous recontacte avec une proposition chiffrée. Vous êtes libre de l’accepter ou non.</li>
          </ol>
          <p>
            Il n’y a pas de prix affiché pour cette formule : chaque trajet est différent, le tarif est donc établi au cas par cas par l’agence. Votre demande ne vous engage à rien.
          </p>

          <h2>Bien décrire votre besoin</h2>
          <p>Plus votre demande est précise, plus la réponse sera rapide. Pensez à indiquer :</p>
          <ul>
            <li>la nature et le volume approximatif de ce qu’il faut transporter, et la présence d’objets lourds ;</li>
            <li>les adresses de départ et d’arrivée, et les contraintes d’accès (étage, ascenseur, rue étroite, stationnement) ;</li>
            <li>la date et le créneau horaire souhaités, et votre souplesse éventuelle.</li>
          </ul>
          <p>
            Vous préférez conduire vous-même ? Consultez nos <Link href="/catalogue">utilitaires disponibles</Link> ou notre guide <Link href="/guide/quel-utilitaire-choisir">Quel utilitaire choisir ?</Link>
          </p>
        </Prose>
      </div>
      <PageFaq
        items={[
          ['Combien coûte un utilitaire avec chauffeur ?', 'Le tarif dépend du trajet, de la durée et du véhicule nécessaire. Il n’est pas calculé automatiquement : l’agence vous envoie une proposition chiffrée après étude de votre demande.'],
          ['La demande m’engage-t-elle ?', 'Non. Vous recevez une proposition, que vous êtes libre d’accepter ou de refuser.'],
          ['Sous quel délai l’agence répond-elle ?', 'L’agence traite les demandes dans l’ordre d’arrivée. Pour une date proche, précisez-le dans votre message et contactez directement l’agence.'],
        ]}
      />
      <RelatedLinks current="/avec-chauffeur" />
    </>
  );
}
