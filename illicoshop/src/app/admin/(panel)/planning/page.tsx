import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { SearchBox } from '@/components/SearchBox';
import { fold, matches, vehicleHaystack } from '@/lib/search';
import { Empty, Field, PageHeader, Panel, Stat } from '@/components/admin';
import { ActionForm, SubmitButton } from '@/components/forms';
import { addBlockAction, removeBlockAction } from '../../actions';
import { holdsSlot } from '@/lib/availability';
import { getStore } from '@/lib/db';
import { defaultPeriod } from '@/lib/period';
import { addParisDays, fmtShortDateTime, parisDayStart, parseParisInput, toParisInput } from '@/lib/time';

export const metadata: Metadata = { title: 'Planning' };

const VIEWS = [7, 14, 30] as const;
const HALF_DAY = 12 * 3_600_000;
const weekdayFmt = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', weekday: 'short' });
const dayNumFmt = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', day: 'numeric' });
const monthFmt = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', month: 'long', year: 'numeric' });
const rangeFmt = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', day: 'numeric', month: 'short' });
const longDayFmt = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', weekday: 'long', day: 'numeric', month: 'long' });
const isoDay = (utcMs: number) => toParisInput(utcMs).slice(0, 10);
const isWeekend = (utcMs: number) => ['sam.', 'dim.'].includes(weekdayFmt.format(new Date(utcMs + HALF_DAY)));

/** Couleur d'une réservation sur la frise, selon son statut. */
const BAR: Record<string, string> = {
  attente_paiement: 'border border-dashed border-amber-500 bg-amber-50 text-amber-950',
  attente_validation: 'bg-amber-300 text-amber-950',
  confirmee: 'bg-ink text-white',
  en_cours: 'bg-sky-600 text-white',
  terminee: 'bg-slate-200 text-slate-600',
  cloturee: 'bg-slate-200 text-slate-600',
};
const LEGEND: [string, string][] = [
  ['border border-dashed border-amber-500 bg-amber-50', 'Paiement en cours'],
  ['bg-amber-300', 'À valider'],
  ['bg-ink', 'Confirmée'],
  ['bg-sky-600', 'En cours'],
  ['bg-red-600', 'En retard'],
  ['bg-slate-200', 'Terminée'],
  ['bg-red-200', 'Blocage'],
];

export default async function PlanningPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const db = await getStore().read();
  const now = Date.now();
  const today = parisDayStart(now);
  const DAYS = VIEWS.find((n) => String(n) === sp.vue) ?? 14;
  const search = (sp.q ?? '').trim().slice(0, 80);
  const from = parisDayStart((sp.du && parseParisInput(`${sp.du}T12:00`)) || now);
  const days = Array.from({ length: DAYS }, (_, i) => parisDayStart(from + HALF_DAY, i));
  const to = parisDayStart(from + HALF_DAY, DAYS);
  const span = to - from;
  const href = (du: number | null, vue: number = DAYS) => {
    const q = new URLSearchParams();
    if (search) q.set('q', search);
    if (du !== null) q.set('du', isoDay(du));
    if (vue !== 14) q.set('vue', String(vue));
    const qs = q.toString();
    return `/admin/planning${qs ? `?${qs}` : ''}`;
  };
  const shift = (n: number) => href(parisDayStart(from + HALF_DAY, n));
  const bar = (s: number, e: number) => {
    const left = Math.max(0, (s - from) / span) * 100;
    const right = Math.min(1, (e - from) / span) * 100;
    return { left: `${left}%`, width: `max(${(right - left).toFixed(3)}%, 0.5rem)` };
  };
  const cols = { gridTemplateColumns: `repeat(${DAYS}, minmax(0, 1fr))` };
  const minWidth = DAYS === 7 ? 'min-w-[44rem]' : DAYS === 14 ? 'min-w-[60rem]' : 'min-w-[104rem]';
  const def = defaultPeriod(now);
  const upcomingBlocks = db.blocks.filter((b) => b.endUtc > now).sort((a, b) => a.startUtc - b.startUtc);

  // Réservations qui occupent (ou ont occupé) un véhicule : les demandes impayées expirées, refusées ou annulées n'apparaissent pas.
  const shown = db.reservations.filter((r) => holdsSlot(r, now) || r.status === 'terminee' || r.status === 'cloturee');
  const live = shown.filter((r) => holdsSlot(r, now));
  const fleet = db.vehicles.filter((v) => v.confirmed);
  const busyNow = (id: string) => live.some((r) => r.vehicleId === id && ((r.startUtc <= now && r.endUtc > now) || (r.status === 'en_cours' && !r.return))) || db.blocks.some((b) => b.vehicleId === id && b.startUtc <= now && b.endUtc > now);
  const tomorrow = parisDayStart(now, 1);
  const firm = live.filter((r) => r.status !== 'attente_paiement');
  const departuresToday = firm.filter((r) => r.startUtc >= today && r.startUtc < tomorrow && !r.departure).length;
  const returnsToday = firm.filter((r) => r.endUtc >= today && r.endUtc < tomorrow && !r.return).length;
  const toValidate = db.reservations.filter((r) => r.status === 'attente_validation').length;

  // Agenda : départs et retours des 7 prochains jours, jour par jour.
  const agendaEnd = parisDayStart(now, 7);
  const moves = firm
    .flatMap((r) => [
      { at: r.startUtc, kind: 'depart' as const, done: !!r.departure, r },
      { at: r.endUtc, kind: 'retour' as const, done: !!r.return, r },
    ])
    .filter((m) => !m.done && m.at < agendaEnd && (m.at >= today || (m.kind === 'retour' && m.r.status === 'en_cours')))
    .sort((a, b) => a.at - b.at);
  const agenda = new Map<string, typeof moves>();
  for (const m of moves) {
    const late = m.at < today;
    const key = late ? 'En retard' : m.at < tomorrow ? 'Aujourd’hui' : m.at < parisDayStart(now, 2) ? 'Demain' : longDayFmt.format(new Date(m.at));
    agenda.set(key, [...(agenda.get(key) ?? []), m]);
  }
  const months = days.reduce<{ label: string; count: number }[]>((acc, d) => {
    const label = monthFmt.format(new Date(d + HALF_DAY));
    if (acc.at(-1)?.label === label) acc.at(-1)!.count++;
    else acc.push({ label, count: 1 });
    return acc;
  }, []);
  // Case d'aujourd'hui : départ à la prochaine demi-heure (un départ à 9 h serait déjà passé l'après-midi).
  const todaySlot = toParisInput(Math.ceil(now / 1_800_000) * 1_800_000);
  // Recherche : un véhicule (modèle, code, immatriculation, caractéristique) ou un client présent sur la période.
  const rowsShown = db.vehicles.filter((v) => !search || matches(`${vehicleHaystack(v, { internal: true })} ${fold(shown.filter((r) => r.vehicleId === v.id && r.startUtc < to && r.endUtc > from).map((r) => `${r.customer.name} ${r.number}`).join(' '))}`, search));
  const nowPct = now >= from && now < to ? ((now - from) / span) * 100 : null;

  return (
    <>
      <PageHeader title="Planning" subtitle={`Du ${rangeFmt.format(new Date(from))} au ${rangeFmt.format(new Date(to - HALF_DAY))} · ${fleet.length} véhicules`}>
        <Link href="/admin/reservations/nouvelle" className="btn btn-primary btn-sm">
          + Nouvelle réservation
        </Link>
      </PageHeader>

      <div className="mb-5 grid grid-cols-2 gap-3 sm:mb-6 sm:gap-4 lg:grid-cols-4">
        <Stat label="Départs aujourd’hui" value={departuresToday} />
        <Stat label="Retours aujourd’hui" value={returnsToday} />
        <Stat label="Libres en ce moment" value={`${fleet.filter((v) => !busyNow(v.id)).length} / ${fleet.length}`} />
        <Stat label="À valider" value={toValidate} href="/admin/reservations" tone={toValidate ? 'border-amber-300 bg-amber-50' : ''} />
      </div>

      <Panel>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Link href={shift(-DAYS)} className="btn btn-outline btn-sm" aria-label="Période précédente">
              ←
            </Link>
            <Link href={href(null)} className="btn btn-outline btn-sm">
              Aujourd’hui
            </Link>
            <Link href={shift(DAYS)} className="btn btn-outline btn-sm" aria-label="Période suivante">
              →
            </Link>
            <form method="get" action="/admin/planning" className="ml-1 hidden items-center gap-2 sm:flex">
              {DAYS !== 14 && <input type="hidden" name="vue" value={DAYS} />}
              {search && <input type="hidden" name="q" value={search} />}
              <label htmlFor="du" className="sr-only">
                Aller à une date
              </label>
              <input id="du" type="date" name="du" defaultValue={isoDay(from)} className="input h-9 w-auto py-1 text-sm" />
              <button type="submit" className="btn btn-outline btn-sm">
                Aller
              </button>
            </form>
          </div>
          <div className="inline-flex rounded-lg border border-line p-0.5 text-sm font-semibold" role="group" aria-label="Durée affichée">
            {VIEWS.map((n) => (
              <Link key={n} href={href(sp.du ? from : null, n)} aria-current={n === DAYS ? 'true' : undefined} className={`rounded-md px-3 py-1.5 ${n === DAYS ? 'bg-ink text-white' : 'text-muted hover:text-ink'}`}>
                {n} jours
              </Link>
            ))}
          </div>
        </div>

        <Suspense fallback={<div className="mb-4 h-12 rounded-xl border border-line bg-white" />}>
          <SearchBox placeholder="Véhicule, immatriculation ou client…" label="Rechercher dans le planning" className="mb-4 sm:max-w-md" />
        </Suspense>
        <div className="overflow-x-auto rounded-xl border border-line">
          <div className={minWidth}>
            {/* En-tête : mois, puis jours */}
            <div className="flex border-b border-line bg-paper/60">
              <div className="sticky left-0 z-20 w-28 shrink-0 border-r border-line bg-paper sm:w-48" />
              <div className="min-w-0 flex-1">
                <div className="grid border-b border-line/70" style={cols}>
                  {months.map((m) => (
                    <div key={m.label} style={{ gridColumn: `span ${m.count}` }} className="truncate border-r border-line/70 px-2 py-1.5 text-xs font-bold capitalize last:border-r-0">
                      {m.label}
                    </div>
                  ))}
                </div>
                <div className="grid text-center" style={cols}>
                  {days.map((d) => (
                    <div key={d} className={`border-r border-line/70 py-1.5 last:border-r-0 ${d === today ? 'bg-lime text-ink' : isWeekend(d) ? 'bg-line/40 text-muted' : 'text-muted'}`}>
                      <span className="block text-[10px] font-semibold uppercase">{weekdayFmt.format(new Date(d + HALF_DAY)).replace('.', '')}</span>
                      <span className={`block text-sm font-bold ${d === today ? '' : 'text-ink'}`}>{dayNumFmt.format(new Date(d + HALF_DAY))}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {rowsShown.length === 0 && <p className="px-4 py-8 text-center text-sm text-muted">Aucun véhicule ni client ne correspond à « {search} ».</p>}
            {rowsShown.map((v) => {
              const res = shown.filter((r) => r.vehicleId === v.id && r.startUtc < to && (r.endUtc > from || (r.status === 'en_cours' && !r.return && now > from)));
              const blocks = db.blocks.filter((b) => b.vehicleId === v.id && b.startUtc < to && b.endUtc > from);
              const busy = busyNow(v.id);
              return (
                <div key={v.id} className="group/row flex border-b border-line/70 last:border-b-0">
                  <div className="sticky left-0 z-20 flex w-28 shrink-0 flex-col justify-center border-r border-line bg-white px-2 py-2 text-xs leading-snug sm:w-48 sm:px-3 sm:text-sm">
                    <Link href={`/admin/vehicules/${v.id}`} className="font-semibold hover:underline">
                      <span className="mr-1 rounded bg-paper px-1 py-0.5 font-mono text-[11px] font-bold">{v.id}</span>
                      {v.name}
                    </Link>
                    <span className="mt-0.5 flex items-center gap-1.5 text-[11px] text-muted">
                      <span className={`inline-block size-2 rounded-full ${!v.confirmed ? 'bg-slate-300' : busy ? 'bg-sky-600' : 'bg-emerald-500'}`} />
                      {!v.confirmed ? 'Non confirmé' : busy ? 'Sorti ou bloqué' : 'Libre'}
                      {v.confirmed && v.status !== 'publie' && ' · hors site'}
                    </span>
                  </div>
                  <div className="relative min-h-14 min-w-0 flex-1">
                    {/* Cases du jour : un clic sur une case libre ouvre la saisie d'une réservation ce jour-là. */}
                    <div className="absolute inset-0 grid" style={cols}>
                      {days.map((d) => {
                        const tint = d === today ? 'bg-lime/15' : isWeekend(d) ? 'bg-line/30' : '';
                        const cls = `border-r border-line/60 last:border-r-0 ${tint}`;
                        if (!v.confirmed || d < today) return <div key={d} className={cls} />;
                        return (
                          <Link
                            key={d}
                            prefetch={false}
                            href={`/admin/reservations/nouvelle?vehicule=${v.id}&debut=${d === today ? todaySlot : `${isoDay(d + HALF_DAY)}T09:00`}&fin=${d === today ? toParisInput(addParisDays(parseParisInput(todaySlot)!, 1)) : `${isoDay(parisDayStart(d + HALF_DAY, 1) + HALF_DAY)}T09:00`}`}
                            aria-label={`Nouvelle réservation ${v.id} le ${rangeFmt.format(new Date(d + HALF_DAY))}`}
                            title="Nouvelle réservation ce jour-là"
                            className={`${cls} flex items-center justify-center text-lg font-bold text-transparent transition hover:bg-lime/40 hover:text-ink focus-visible:bg-lime/40 focus-visible:text-ink`}
                          >
                            +
                          </Link>
                        );
                      })}
                    </div>
                    {res.map((r) => {
                      // Location en retard : la barre s'étire jusqu'à maintenant, le véhicule n'est pas rentré.
                      const overdue = r.status === 'en_cours' && !r.return && r.endUtc < now;
                      return (
                      <Link
                        key={r.id}
                        href={`/admin/reservations/${r.id}`}
                        style={bar(r.startUtc, overdue ? now : r.endUtc)}
                        title={`${r.number} · ${r.customer.name} · ${fmtShortDateTime(r.startUtc)} → ${fmtShortDateTime(r.endUtc)}${overdue ? ' · EN RETARD' : ''}`}
                        className={`absolute top-2.5 z-10 flex h-9 items-center gap-1.5 overflow-hidden px-2 text-xs font-semibold whitespace-nowrap shadow-sm transition hover:brightness-95 hover:shadow ${r.startUtc < from ? 'rounded-l-none' : 'rounded-l-lg'} ${r.endUtc > to ? 'rounded-r-none' : 'rounded-r-lg'} ${overdue ? 'bg-red-600 text-white' : (BAR[r.status] ?? 'bg-ink text-white')}`}
                      >
                        <span className="font-mono text-[11px] opacity-80">{r.number.slice(-4)}</span>
                        <span className="truncate">{overdue ? `En retard · ${r.customer.name}` : r.customer.name}</span>
                      </Link>
                      );
                    })}
                    {blocks.map((b) => (
                      <span
                        key={b.id}
                        style={bar(b.startUtc, b.endUtc)}
                        title={`Blocage : ${b.reason} · ${fmtShortDateTime(b.startUtc)} → ${fmtShortDateTime(b.endUtc)}`}
                        className="absolute top-2.5 z-10 flex h-9 items-center overflow-hidden rounded-lg bg-[repeating-linear-gradient(45deg,#fecaca,#fecaca_6px,#fee2e2_6px,#fee2e2_12px)] px-2 text-xs font-semibold whitespace-nowrap text-red-900"
                      >
                        <span className="truncate">{b.reason}</span>
                      </span>
                    ))}
                    {nowPct !== null && <span aria-hidden="true" style={{ left: `${nowPct}%` }} className="pointer-events-none absolute inset-y-0 z-10 w-0.5 bg-red-500/80" />}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
        <p className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-muted">
          {LEGEND.map(([cls, label]) => (
            <span key={label} className="inline-flex items-center gap-1.5">
              <span className={`inline-block size-3 rounded-sm ${cls}`} />
              {label}
            </span>
          ))}
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-3 w-0.5 bg-red-500" />
            Maintenant
          </span>
          <span>Cliquez sur une case libre pour saisir une réservation. Préparation entre deux locations : {db.settings.prepMinutes} min.</span>
        </p>
      </Panel>

      <Panel title="Départs et retours des 7 prochains jours" className="mt-5 sm:mt-6">
        {agenda.size ? (
          <div className="space-y-5">
            {[...agenda].map(([day, list]) => (
              <div key={day}>
                <h3 className={`mb-2 text-xs font-bold tracking-wide uppercase ${day === 'En retard' ? 'text-red-700' : 'text-muted'}`}>{day}</h3>
                <ul className="divide-y divide-line/70 rounded-xl border border-line">
                  {list.map((m) => (
                    <li key={m.r.id + m.kind}>
                      <Link href={`/admin/reservations/${m.r.id}${m.kind === 'depart' && m.r.status === 'confirmee' ? '/depart' : m.kind === 'retour' && m.r.status === 'en_cours' ? '/retour' : ''}`} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2.5 text-sm transition hover:bg-paper sm:px-4">
                        <span className="w-24 shrink-0 font-mono text-xs font-bold sm:w-28">{day === 'En retard' ? fmtShortDateTime(m.at).slice(0, 5) + ' ' + fmtShortDateTime(m.at).slice(-5) : fmtShortDateTime(m.at).slice(-5)}</span>
                        <span className={`w-16 shrink-0 rounded-md px-2 py-0.5 text-center text-xs font-bold ${m.kind === 'depart' ? 'bg-lime text-ink' : 'bg-ink text-white'}`}>{m.kind === 'depart' ? 'Départ' : 'Retour'}</span>
                        <span className="order-last min-w-0 basis-full sm:order-none sm:flex-1 sm:basis-0 sm:truncate">
                          <strong>{m.r.vehicleId}</strong> {m.r.vehicleName} · {m.r.customer.name}
                        </span>
                        <span className="ml-auto text-xs text-muted">
                          {m.r.customer.phone} · {m.r.number}
                          {m.r.status === 'attente_validation' && <span className="ml-2 rounded bg-amber-200 px-1.5 py-0.5 font-semibold text-amber-950">à valider</span>}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        ) : (
          <Empty>Aucun départ ni retour prévu dans les 7 prochains jours.</Empty>
        )}
      </Panel>

      <div className="mt-5 grid gap-4 sm:mt-6 sm:gap-6 lg:grid-cols-2">
        <Panel title="Bloquer un véhicule">
          <ActionForm action={addBlockAction} className="grid gap-3 sm:grid-cols-2" resetOnSuccess>
            <div className="sm:col-span-2">
              <label className="label" htmlFor="vehicleId">
                Véhicule
              </label>
              <select id="vehicleId" name="vehicleId" className="input">
                {db.vehicles.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.id} · {v.name}
                  </option>
                ))}
              </select>
            </div>
            <Field label="Du" name="debut" type="datetime-local" required defaultValue={def.debut} />
            <Field label="Au" name="fin" type="datetime-local" required defaultValue={def.fin} />
            <Field label="Motif" name="reason" required className="sm:col-span-2" placeholder="Entretien, contrôle technique…" />
            <div className="sm:col-span-2">
              <SubmitButton className="btn btn-dark btn-sm">Ajouter le blocage</SubmitButton>
            </div>
          </ActionForm>
        </Panel>
        <Panel title="Blocages à venir">
          {upcomingBlocks.length ? (
            <ul className="divide-y divide-line text-sm">
              {upcomingBlocks.map((b) => (
                <li key={b.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <span>
                    <strong>{b.vehicleId}</strong> · {b.reason}
                    <span className="block text-xs text-muted">
                      {fmtShortDateTime(b.startUtc)} → {fmtShortDateTime(b.endUtc)} · {b.by}
                    </span>
                  </span>
                  <ActionForm action={removeBlockAction} className="">
                    <input type="hidden" name="blockId" value={b.id} />
                    <SubmitButton className="btn btn-danger btn-sm" confirm="Supprimer ce blocage ?">
                      Supprimer
                    </SubmitButton>
                  </ActionForm>
                </li>
              ))}
            </ul>
          ) : (
            <Empty>Aucun blocage.</Empty>
          )}
        </Panel>
      </div>
    </>
  );
}
