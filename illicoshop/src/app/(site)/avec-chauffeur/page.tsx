import type { Metadata } from 'next';
import { pageMeta } from '@/lib/seo';
import Link from 'next/link';
import { PageFaq, Prose, RelatedLinks } from '@/components/ContentPage';
import { Breadcrumbs } from '@/components/Seo';
import { Icon } from '@/components/Icon';
import { getStore } from '@/lib/db';

export const metadata: Metadata = pageMeta({
  title: 'Utilitaire avec chauffeur à Toulouse',
  description: 'Utilitaire avec chauffeur à Toulouse : appelez l’agence, décrivez votre trajet et ce qu’il faut transporter, et recevez une proposition chiffrée, sans engagement.',
  path: '/avec-chauffeur',
});

export default async function DriverPage() {
  const { phone, hours } = (await getStore().read()).settings.agency;
  return (
    <>
      <section className="on-dark bg-ink py-9 text-white sm:py-14">
        <div className="container-page max-w-4xl">
          <Breadcrumbs items={[{ label: 'Avec chauffeur' }]} dark />
          <p className="mt-5 text-xs font-bold tracking-[0.18em] text-lime uppercase sm:mt-8">On conduit pour vous</p>
          <h1 className="mt-2 text-3xl leading-tight font-extrabold sm:text-5xl">Utilitaire avec chauffeur, au départ de Toulouse</h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-white/70 sm:text-lg">Un simple appel suffit : expliquez votre trajet à l’agence, elle vous propose un véhicule, un chauffeur et un prix. L’appel ne vous engage à rien.</p>
        </div>
      </section>
      <div className="container-page max-w-4xl pt-6 sm:pt-10">
        <div className="card flex flex-col items-start gap-5 p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
          <div className="min-w-0">
            <p className="text-xs font-bold tracking-[0.18em] text-muted uppercase">Appelez l’agence</p>
            {phone ? (
              <a href={`tel:${phone.replace(/[^+\d]/g, '')}`} className="mt-1 block font-display text-4xl font-extrabold tracking-tight break-words hover:underline sm:text-5xl">
                {phone}
              </a>
            ) : (
              <p className="mt-1 font-display text-2xl font-extrabold sm:text-3xl">Numéro bientôt affiché ici</p>
            )}
            <p className="mt-2 text-sm text-muted">{hours ? `Horaires : ${hours}` : 'Demandez une proposition pour un utilitaire avec chauffeur.'}</p>
          </div>
          {phone ? (
            <a href={`tel:${phone.replace(/[^+\d]/g, '')}`} className="btn btn-primary btn-lg shrink-0">
              <Icon name="phone" className="size-5" /> Appeler
            </a>
          ) : (
            <Link href="/agence" className="btn btn-dark btn-lg shrink-0">
              Voir l’agence <Icon name="arrow" className="size-4" />
            </Link>
          )}
        </div>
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
            <li>Vous appelez l’agence et vous décrivez votre besoin : date, lieu de départ, lieu d’arrivée, ce qu’il faut transporter.</li>
            <li>L’agence choisit avec vous le véhicule adapté et vérifie la disponibilité d’un chauffeur.</li>
            <li>Elle vous annonce un prix. Vous êtes libre de l’accepter ou non.</li>
          </ol>
          <p>Il n’y a pas de prix affiché pour cette formule : chaque trajet est différent, le tarif est donc établi au cas par cas par l’agence.</p>

          <h2>Avant d’appeler</h2>
          <p>Pour obtenir une réponse précise dès le premier appel, ayez sous la main :</p>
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
          ['Combien coûte un utilitaire avec chauffeur ?', 'Le tarif dépend du trajet, de la durée et du véhicule nécessaire. L’agence vous l’annonce par téléphone, après avoir pris connaissance de votre besoin.'],
          ['L’appel m’engage-t-il ?', 'Non. Vous recevez une proposition, que vous êtes libre d’accepter ou de refuser.'],
          ['Puis-je réserver en ligne un utilitaire avec chauffeur ?', 'Non, cette formule se réserve uniquement par téléphone. La réservation en ligne concerne les utilitaires que vous conduisez vous-même.'],
        ]}
      />
      <RelatedLinks current="/avec-chauffeur" />
    </>
  );
}
