import type { Metadata } from 'next';
import Link from 'next/link';
import { Logo } from '@/components/SiteChrome';
import { logoutAction } from '../actions';
import { requireUser, roleAtLeast } from '@/lib/auth';
import { getConfig, paymentProviderName } from '@/lib/config';
import { getStore } from '@/lib/db';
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
  const db = getStore().read();
  const counts = {
    pending: db.reservations.filter((r) => r.status === 'attente_validation').length,
    alerts: db.alerts.filter((a) => !a.resolvedAt).length,
    drivers: db.driverRequests.filter((r) => r.status === 'nouvelle').length,
  };
  const simulated = paymentProviderName() === 'simulation';
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[16rem_1fr]">
      <aside className="on-dark bg-ink text-white lg:sticky lg:top-0 lg:h-dvh lg:overflow-y-auto">
        <div className="flex items-center justify-between p-5">
          <Logo />
        </div>
        <nav className="flex gap-1 overflow-x-auto px-3 pb-3 lg:flex-col lg:overflow-visible" aria-label="Navigation de l’espace agence">
          {NAV.filter((n) => roleAtLeast(user.role, n.min)).map((n) => (
            <Link key={n.href} href={n.href} className="flex items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium whitespace-nowrap text-white/80 hover:bg-white/10 hover:text-white">
              {n.label}
              {n.badge && counts[n.badge] > 0 && <span className="rounded-full bg-lime px-2 py-0.5 text-xs font-bold text-ink">{counts[n.badge]}</span>}
            </Link>
          ))}
        </nav>
        <div className="border-t border-ink-line p-5 text-xs text-white/60">
          <p className="font-semibold text-white">{user.name}</p>
          <p>
            {user.email} · {ROLE_LABEL[user.role]}
          </p>
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1">
            <Link href="/admin/compte" className="hover:text-lime">
              Mot de passe
            </Link>
            <Link href="/" className="hover:text-lime">
              Voir le site
            </Link>
            <form action={logoutAction}>
              <button className="cursor-pointer hover:text-lime">Déconnexion</button>
            </form>
          </div>
        </div>
      </aside>
      <div className="min-w-0">
        {simulated && (
          <div className="bg-amber-300 px-4 py-2 text-center text-xs font-semibold" role="note">
            Mode {getConfig().mode === 'demo' ? 'démonstration' : ''} — paiements et cautions en ligne simulés (aucune clé Stripe configurée).
          </div>
        )}
        {getConfig().ephemeralStorage && (
          <div className="bg-red-600 px-4 py-2 text-center text-xs font-semibold text-white" role="alert">
            Stockage temporaire : sur cet hébergement, les données (réservations, comptes, réglages) ne sont pas conservées et peuvent être réinitialisées à tout moment. À utiliser uniquement pour une démonstration.
          </div>
        )}
        <main className="mx-auto max-w-6xl p-4 pb-20 sm:p-8">{children}</main>
      </div>
    </div>
  );
}
