import type { Metadata } from 'next';
import Link from 'next/link';
import { AdminNav } from '@/components/AdminNav';
import { NavProgress } from '@/components/NavProgress';
import { Logo } from '@/components/SiteChrome';
import { logoutAction } from '../actions';
import { requireUser, roleAtLeast } from '@/lib/auth';
import { ClerkSignOut } from '@/components/SignOut';
import { clerkEnabled, demoAccountActive, getConfig, isHosted, paymentProviderName } from '@/lib/config';
import { getStore } from '@/lib/db';
import { lateInfo } from '@/lib/lateness';
import { ROLE_LABEL } from '@/lib/format';
import type { Role } from '@/lib/types';

export const metadata: Metadata = { title: { default: 'Espace agence', template: '%s · Espace agence' }, robots: { index: false, follow: false } };

const NAV: { href: string; label: string; min: Role; badge?: 'pending' | 'alerts' | 'drivers' }[] = [
  { href: '/admin', label: 'Tableau de bord', min: 'agent' },
  { href: '/admin/reservations', label: 'Réservations', min: 'agent', badge: 'pending' },
  { href: '/admin/planning', label: 'Planning', min: 'agent' },
  { href: '/admin/vehicules', label: 'Véhicules', min: 'agent' },
  { href: '/admin/finance', label: 'Paiements et cautions', min: 'agent', badge: 'alerts' },
  { href: '/admin/chauffeur', label: 'Demandes chauffeur', min: 'agent', badge: 'drivers' },
  { href: '/admin/parametres', label: 'Paramètres et options', min: 'responsable' },
  { href: '/admin/utilisateurs', label: 'Utilisateurs', min: 'admin' },
  { href: '/admin/audit', label: 'Journal d’audit', min: 'responsable' },
];

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser('agent');
  const db = (await getStore().read());
  const counts = {
    pending: db.reservations.filter((r) => r.status === 'attente_validation').length,
    alerts: db.alerts.filter((a) => !a.resolvedAt).length,
    drivers: db.driverRequests.filter((r) => r.status === 'nouvelle').length,
  };
  // Retours en retard : alerte visible en haut de chaque page de l'espace agence.
  const now = Date.now();
  const late = db.reservations
    .map((r) => ({ r, info: lateInfo(r, now) }))
    .filter((x): x is { r: (typeof db.reservations)[number]; info: NonNullable<ReturnType<typeof lateInfo>> } => !!x.info)
    .sort((a, b) => b.info.ms - a.info.ms);
  const simulated = paymentProviderName() === 'simulation';
  const clerk = clerkEnabled();
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[16rem_1fr]">
      <NavProgress />
      {/* Téléphone : en-tête compact et fixe (logo, actions, menu défilant). Ordinateur : colonne latérale. */}
      <aside className="on-dark sticky top-0 z-30 bg-ink text-white print:hidden lg:h-dvh lg:overflow-y-auto">
        <div className="flex items-center justify-between gap-3 px-4 pt-3 pb-2 lg:p-5">
          <Logo />
          <div className="flex items-center gap-1 text-xs font-medium text-white/70 lg:hidden">
            <Link href="/" className="tap hidden px-2 hover:text-lime min-[360px]:inline-flex">
              Site
            </Link>
            {!clerk && (
              <Link href="/admin/compte" className="tap px-2 hover:text-lime">
                Compte
              </Link>
            )}
            {clerk ? (
              <ClerkSignOut className="tap cursor-pointer px-2 hover:text-lime">Déconnexion</ClerkSignOut>
            ) : (
              <form action={logoutAction}>
                <button className="tap cursor-pointer px-2 hover:text-lime">Déconnexion</button>
              </form>
            )}
          </div>
        </div>
        <AdminNav items={NAV.filter((n) => roleAtLeast(user.role, n.min)).map((n) => ({ href: n.href, label: n.label, count: n.badge ? counts[n.badge] : 0 }))} />
        <div className="hidden border-t border-ink-line p-5 text-xs text-white/60 lg:block">
          <p className="font-semibold text-white">{user.name}</p>
          <p>
            {user.email} · {ROLE_LABEL[user.role]}
          </p>
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1">
            {!clerk && (
              <Link href="/admin/compte" className="hover:text-lime">
                Mot de passe
              </Link>
            )}
            <Link href="/" className="hover:text-lime">
              Voir le site
            </Link>
            {clerk ? (
              <ClerkSignOut className="cursor-pointer hover:text-lime">Déconnexion</ClerkSignOut>
            ) : (
              <form action={logoutAction}>
                <button className="cursor-pointer hover:text-lime">Déconnexion</button>
              </form>
            )}
          </div>
        </div>
      </aside>
      <div className="min-w-0">
        {simulated && (
          <div className="bg-amber-300 px-4 py-2 text-center text-[11px] leading-snug font-semibold sm:text-xs print:hidden" role="note">
            Mode {getConfig().mode === 'demo' ? 'démonstration' : ''} — paiements et cautions en ligne simulés (aucune clé Stripe configurée).
          </div>
        )}
        {demoAccountActive() && isHosted() && (
          <div className="bg-red-600 px-4 py-2 text-center text-xs font-semibold text-white print:hidden" role="alert">
            Compte de démonstration actif sur un site public : ses identifiants sont affichés sur la page de connexion, n’importe qui peut entrer ici. N’enregistrez aucune donnée ni pièce d’identité réelle tant que ADMIN_EMAIL et
            ADMIN_PASSWORD ne sont pas définis chez l’hébergeur.
          </div>
        )}
        {getConfig().ephemeralStorage && (
          <div className="bg-red-600 px-4 py-2 text-center text-xs font-semibold text-white print:hidden" role="alert">
            Stockage temporaire : sur cet hébergement, les données (réservations, comptes, réglages) ne sont pas conservées et peuvent être réinitialisées à tout moment. À utiliser uniquement pour une démonstration.
          </div>
        )}
        {late.length > 0 && (
          <div className="bg-red-600 px-4 py-2.5 text-white print:hidden" role="alert">
            <div className="mx-auto flex max-w-6xl flex-col gap-1.5 sm:px-4">
              <p className="text-sm font-bold">
                {late.length === 1 ? 'Un véhicule n’est pas rentré à l’heure prévue' : `${late.length} véhicules ne sont pas rentrés à l’heure prévue`}
              </p>
              <ul className="space-y-1 text-sm">
                {late.slice(0, 3).map(({ r, info }) => (
                  <li key={r.id} className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span>
                      <strong>{r.vehicleName}</strong> · {r.customer.name} · en retard de <strong>{info.label}</strong>
                      {info.days > 0 ? ` · ${info.days} jour${info.days > 1 ? 's' : ''} de retard à facturer` : info.inGrace ? ' · dans la marge d’une heure' : ' · journée entamée déjà payée'}
                    </span>
                    <span className="flex gap-2">
                      <a href={`tel:${r.customer.phone.replace(/[^+\d]/g, '')}`} className="rounded-md bg-white/15 px-2 py-0.5 text-xs font-bold hover:bg-white/25">
                        Appeler {r.customer.phone}
                      </a>
                      <Link href={`/admin/reservations/${r.id}/retour`} className="rounded-md bg-white px-2 py-0.5 text-xs font-bold text-red-700 hover:bg-red-50">
                        Faire le retour
                      </Link>
                    </span>
                  </li>
                ))}
              </ul>
              {late.length > 3 && (
                <Link href="/admin" className="text-xs font-semibold underline">
                  Voir les {late.length} retards sur le tableau de bord
                </Link>
              )}
            </div>
          </div>
        )}
        <main className="mx-auto max-w-6xl px-4 pt-5 pb-20 sm:p-8 print:max-w-none print:p-0">{children}</main>
      </div>
    </div>
  );
}
