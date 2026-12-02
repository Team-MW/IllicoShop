import Link from 'next/link';
import { Empty, PageHeader, Panel, Stat } from '@/components/admin';
import { getConfig, paymentProviderName } from '@/lib/config';
import { getStore } from '@/lib/db';
import { computeTotals, currentDeposit, depositView } from '@/lib/finance';
import { euro } from '@/lib/format';
import { mailConfigured } from '@/lib/mail';
import { fmtDuration, lateInfo } from '@/lib/lateness';
import { cleanupExpired } from '@/lib/services';
import { fmtDate, fmtShortDate, fmtTime, parisDayStart } from '@/lib/time';
import type { Reservation } from '@/lib/types';

type Tone = 'red' | 'amber' | 'ink' | 'muted';

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

interface Todo {
  key: string;
  tone: Tone;
  /** Moment utile pour trier (heure de départ, de retour…). */
  at: number;
  title: string;
  detail: string;
  href: string;
  action: string;
}

const TONE: Record<Tone, string> = {
  red: 'border-l-red-600',
  amber: 'border-l-amber-500',
  ink: 'border-l-ink',
  muted: 'border-l-line',
};
const BTN: Record<Tone, string> = {
  red: 'btn bg-red-600 text-white hover:bg-red-700',
  amber: 'btn btn-primary',
  ink: 'btn btn-primary',
  muted: 'btn btn-outline',
};

/** Tableau de bord de l'agence : d'abord ce qu'il y a à faire, avec l'action directe, puis la journée et les jours qui viennent. */
export default async function DashboardPage() {
  await cleanupExpired(); // les demandes restées impayées libèrent leur créneau avant le calcul
  const db = await getStore().read();
  const now = Date.now();
  const dayStart = parisDayStart(now);
  const dayEnd = parisDayStart(now, 1);
  const today = (t: number) => t >= dayStart && t < dayEnd;
  const due = (r: Reservation) => computeTotals(r, db.payments).dueCents;
  const who = (r: Reservation) => `${r.number} · ${r.customer.name} · ${r.vehicleName}`;

  // ── À faire ──
  const smtp = mailConfigured();
  const todos: Todo[] = [];
  for (const r of db.reservations) {
    const late = lateInfo(r, now);
    if (late) {
      todos.push({
        key: `late-${r.id}`,
        tone: 'red',
        at: r.endUtc,
        title: `Retour en retard de ${late.label} (prévu le ${fmtShortDate(r.endUtc)} à ${fmtTime(r.endUtc)})`,
        detail: `${who(r)} · ${r.customer.phone} · ${late.days > 0 ? `${late.days} jour${late.days > 1 ? 's' : ''} de retard = ${euro(late.feeCents)} si rendu maintenant` : 'dans la marge d’une heure, rien de facturé'}`,
        href: `/admin/reservations/${r.id}/retour`,
        action: 'Faire le retour',
      });
    } else if ((r.status === 'confirmee' || r.status === 'attente_validation') && !r.departure && r.startUtc < dayEnd) {
      const notes = [r.status === 'attente_validation' ? 'à valider' : null, due(r) > 0 ? `reste ${euro(due(r))}` : null].filter(Boolean).join(' · ');
      todos.push({
        key: `dep-${r.id}`,
        tone: r.startUtc < now ? 'amber' : 'ink',
        at: r.startUtc,
        title: `Départ ${today(r.startUtc) ? `aujourd’hui à ${fmtTime(r.startUtc)}` : `prévu le ${fmtShortDate(r.startUtc)}, pas encore fait`}`,
        detail: `${who(r)}${notes ? ` · ${notes}` : ''}`,
        href: `/admin/reservations/${r.id}/depart`,
        action: 'Démarrer le départ',
      });
    } else if (r.status === 'en_cours' && !r.return && today(r.endUtc)) {
      todos.push({ key: `ret-${r.id}`, tone: 'ink', at: r.endUtc, title: `Retour aujourd’hui à ${fmtTime(r.endUtc)}`, detail: `${who(r)} · ${r.customer.phone}`, href: `/admin/reservations/${r.id}/retour`, action: 'Faire le retour' });
    } else if (r.status === 'attente_validation') {
      todos.push({ key: `val-${r.id}`, tone: 'amber', at: r.startUtc, title: `À valider · départ le ${fmtShortDate(r.startUtc)} à ${fmtTime(r.startUtc)}`, detail: who(r), href: `/admin/reservations/${r.id}`, action: 'Ouvrir et valider' });
    } else if (r.status === 'terminee') {
      const rest = due(r);
      const dep = depositView(currentDeposit(r, db.deposits), now);
      const what = rest > 0 ? `Reste ${euro(rest)} à encaisser` : dep === 'authorized' ? 'Caution à libérer (ou à retenir)' : 'Prête à clôturer';
      todos.push({ key: `end-${r.id}`, tone: rest > 0 ? 'amber' : 'muted', at: r.return?.atUtc ?? r.endUtc, title: `Véhicule rendu · ${what}`, detail: who(r), href: `/admin/reservations/${r.id}`, action: rest > 0 ? 'Encaisser' : dep === 'authorized' ? 'Gérer la caution' : 'Clôturer' });
    }
    const lastMail = [...(r.mails ?? [])].reverse()[0];
    if (smtp && lastMail && !lastMail.ok && ['confirmee', 'en_cours'].includes(r.status)) {
      todos.push({ key: `mail-${r.id}`, tone: 'muted', at: lastMail.at, title: 'E-mail de confirmation non envoyé', detail: `${who(r)} · ${lastMail.error ?? ''}`, href: `/admin/reservations/${r.id}`, action: 'Renvoyer' });
    }
  }
  // Envoi d'e-mails non configuré sur le serveur : une seule ligne, au lieu d'une par réservation.
  const mailFailures = db.reservations.filter((r) => ['confirmee', 'en_cours'].includes(r.status) && (r.mails ?? []).at(-1)?.ok === false).length;
  if (!smtp && mailFailures) {
    todos.push({ key: 'smtp', tone: 'muted', at: now, title: 'Les e-mails de confirmation ne partent pas', detail: `Réglages SMTP absents sur le serveur · ${mailFailures} client${mailFailures > 1 ? 's' : ''} sans e-mail de confirmation`, href: '/admin/reservations?statut=confirmee', action: 'Voir les réservations' });
  }
  for (const a of db.alerts.filter((x) => !x.resolvedAt)) {
    todos.push({ key: `alert-${a.id}`, tone: 'red', at: a.createdAt, title: a.message, detail: db.reservations.find((r) => r.id === a.reservationId)?.number ?? '', href: `/admin/reservations/${a.reservationId}`, action: 'Voir' });
  }
  for (const d of db.deposits.filter((x) => x.status === 'authorized' && x.expiresAt !== null && x.expiresAt <= now)) {
    const r = db.reservations.find((x) => x.id === d.reservationId);
    if (r && ['confirmee', 'en_cours'].includes(r.status)) todos.push({ key: `exp-${d.id}`, tone: 'amber', at: d.expiresAt!, title: 'Empreinte de caution expirée', detail: who(r), href: `/admin/reservations/${r.id}`, action: 'Reprendre la caution' });
  }
  const rank: Record<Tone, number> = { red: 0, amber: 1, ink: 2, muted: 3 };
  todos.sort((a, b) => rank[a.tone] - rank[b.tone] || a.at - b.at);

  // ── Chiffres ──
  const fleet = db.vehicles.filter((v) => v.confirmed);
  const out = (id: string) => db.reservations.some((r) => r.vehicleId === id && r.status === 'en_cours' && !r.return) || db.blocks.some((b) => b.vehicleId === id && b.startUtc <= now && b.endUtc > now);
  const departuresToday = db.reservations.filter((r) => today(r.startUtc) && ['attente_validation', 'confirmee', 'en_cours', 'terminee', 'cloturee'].includes(r.status));
  const returnsToday = db.reservations.filter((r) => today(r.endUtc) && ['confirmee', 'en_cours', 'terminee', 'cloturee'].includes(r.status));
  const monthStart = (() => {
    const d = new Date(dayStart + 12 * 3_600_000);
    return parisDayStart(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1, 12));
  })();
  const monthCents = db.payments.filter((p) => p.status === 'succeeded' && p.createdAt >= monthStart).reduce((s, p) => s + (p.kind === 'refund' ? -p.amountCents : p.amountCents), 0);
  const toCollect = db.reservations.filter((r) => ['confirmee', 'en_cours', 'terminee'].includes(r.status)).reduce((s, r) => s + due(r), 0);

  // ── Aujourd'hui, dans l'ordre des heures ──
  const timeline = [
    ...departuresToday.map((r) => ({ r, at: r.startUtc, kind: 'Départ' as const, done: !!r.departure })),
    ...returnsToday.map((r) => ({ r, at: r.endUtc, kind: 'Retour' as const, done: !!r.return })),
  ].sort((a, b) => a.at - b.at);

  // ── Les 7 prochains jours ──
  const week = Array.from({ length: 7 }, (_, i) => {
    const s = parisDayStart(now, i + 1);
    const e = parisDayStart(now, i + 2);
    const live = db.reservations.filter((r) => ['attente_validation', 'confirmee', 'en_cours'].includes(r.status));
    return { s, dep: live.filter((r) => r.startUtc >= s && r.startUtc < e).length, ret: live.filter((r) => r.endUtc >= s && r.endUtc < e).length };
  });

  const lateCount = db.reservations.filter((r) => lateInfo(r, now)).length;
  const provider = paymentProviderName();
  const stripeTest = provider === 'stripe' && (getConfig().stripeSecretKey ?? '').startsWith('sk_test');
  const unpaid = db.reservations.filter((r) => r.status === 'attente_paiement').length;

  return (
    <>
      <PageHeader title="Tableau de bord" subtitle={cap(fmtDate(now))}>
        <Link href="/admin/planning" className="btn btn-outline">
          Planning
        </Link>
        <Link href="/admin/reservations/nouvelle" className="btn btn-primary">
          Nouvelle réservation
        </Link>
      </PageHeader>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Stat label="Départs aujourd’hui" value={`${departuresToday.filter((r) => r.departure).length} / ${departuresToday.length}`} href="/admin/planning" />
        {lateCount > 0 ? (
          <Stat label="Retours en retard" value={lateCount} href="/admin" tone="border-red-300 bg-red-50 text-red-800" />
        ) : (
          <Stat label="Retours aujourd’hui" value={`${returnsToday.filter((r) => r.return).length} / ${returnsToday.length}`} href="/admin/planning" />
        )}
        <Stat label="Véhicules libres" value={`${fleet.filter((v) => !out(v.id)).length} / ${fleet.length}`} href="/admin/planning" />
        <Stat label="Encaissé ce mois-ci" value={euro(monthCents)} href="/admin/finance" />
      </div>

      <Panel
        title={todos.length ? `À faire (${todos.length})` : 'À faire'}
        aside={toCollect > 0 ? <span className="text-sm font-semibold text-amber-800">Reste à encaisser : {euro(toCollect)}</span> : undefined}
        className="mt-5 sm:mt-6"
      >
        {todos.length ? (
          <ul className="space-y-2">
            {todos.map((t) => (
              <li key={t.key}>
                <Link href={t.href} className={`flex flex-col gap-3 rounded-xl border border-l-4 border-line bg-white px-4 py-3 transition hover:bg-paper sm:flex-row sm:items-center sm:justify-between ${TONE[t.tone]}`}>
                  <span className="min-w-0">
                    <span className={`block font-semibold ${t.tone === 'red' ? 'text-red-700' : ''}`}>{t.title}</span>
                    <span className="block truncate text-sm text-muted">{t.detail}</span>
                  </span>
                  <span className={`${BTN[t.tone]} btn-sm shrink-0 self-start sm:self-auto`}>{t.action}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <Empty>Tout est à jour : aucun départ, retour ou validation en attente.</Empty>
        )}
      </Panel>

      <div className="mt-5 grid gap-4 sm:mt-6 sm:gap-6 lg:grid-cols-2">
        <Panel title="Aujourd’hui">
          {timeline.length ? (
            <ul className="divide-y divide-line text-sm">
              {timeline.map(({ r, at, kind, done }) => (
                <li key={r.id + kind}>
                  <Link href={`/admin/reservations/${r.id}`} className="flex items-center gap-3 py-3 hover:bg-paper">
                    <span className="w-12 shrink-0 font-mono text-xs font-bold">{fmtTime(at).replace(' h ', ':')}</span>
                    <span className={`w-16 shrink-0 rounded-md px-2 py-0.5 text-center text-xs font-bold ${kind === 'Départ' ? 'bg-lime text-ink' : 'bg-ink text-white'}`}>{kind}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{r.vehicleName}</span>
                      <span className="block truncate text-xs text-muted">
                        {r.number} · {r.customer.name}
                      </span>
                    </span>
                    <span className={`shrink-0 text-xs font-semibold ${done ? (kind === 'Retour' && (r.return?.lateMs ?? 0) > 0 ? 'text-red-700' : 'text-emerald-700') : lateInfo(r, now) && kind === 'Retour' ? 'text-red-700' : 'text-muted'}`}>
                      {done ? (kind === 'Retour' && (r.return?.lateMs ?? 0) > 0 ? `Rendu, ${fmtDuration(r.return!.lateMs!)} de retard` : 'Fait ✓') : kind === 'Retour' && lateInfo(r, now) ? `En retard de ${lateInfo(r, now)!.label}` : 'À faire'}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <Empty>Aucun départ ni retour aujourd’hui.</Empty>
          )}
        </Panel>

        <Panel title="Les 7 prochains jours" aside={<Link href="/admin/planning" className="text-sm font-semibold underline">Planning</Link>}>
          <ul className="divide-y divide-line text-sm">
            {week.map((d) => (
              <li key={d.s} className="flex items-center justify-between gap-3 py-2.5">
                <span>{cap(fmtDate(d.s + 12 * 3_600_000))}</span>
                <span className="flex gap-2 text-xs font-semibold">
                  <span className={`rounded-md px-2 py-0.5 ${d.dep ? 'bg-lime text-ink' : 'bg-paper text-muted'}`}>{d.dep} départ{d.dep > 1 ? 's' : ''}</span>
                  <span className={`rounded-md px-2 py-0.5 ${d.ret ? 'bg-ink text-white' : 'bg-paper text-muted'}`}>{d.ret} retour{d.ret > 1 ? 's' : ''}</span>
                </span>
              </li>
            ))}
          </ul>
        </Panel>
      </div>

      <p className="mt-6 text-xs text-muted">
        {db.vehicles.filter((v) => v.status === 'publie').length} véhicules en ligne sur {db.vehicles.length} · paiement en ligne : {provider === 'stripe' ? (stripeTest ? 'Stripe (mode test, aucun vrai débit)' : 'Stripe') : 'simulation'}
        {unpaid ? ` · ${unpaid} demande${unpaid > 1 ? 's' : ''} du site en attente de paiement` : ''}
      </p>
    </>
  );
}
