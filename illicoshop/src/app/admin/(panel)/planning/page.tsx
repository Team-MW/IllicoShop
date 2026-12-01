import type { Metadata } from 'next';
import Link from 'next/link';
import { Empty, Field, PageHeader, Panel } from '@/components/admin';
import { ActionForm, SubmitButton } from '@/components/forms';
import { addBlockAction, removeBlockAction } from '../../actions';
import { holdsSlot } from '@/lib/availability';
import { getStore } from '@/lib/db';
import { defaultPeriod } from '@/lib/period';
import { DAY, fmtShortDateTime, parisDayStart, parseParisInput, toParisInput } from '@/lib/time';

export const metadata: Metadata = { title: 'Planning' };

const DAYS = 14;
const dayFmt = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', weekday: 'short', day: 'numeric' });

export default async function PlanningPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const db = (await getStore().read());
  const now = Date.now();
  const from = parisDayStart((sp.du && parseParisInput(`${sp.du}T12:00`)) || now);
  const to = parisDayStart(from + 12 * 3_600_000, DAYS);
  const span = to - from;
  const days = Array.from({ length: DAYS }, (_, i) => parisDayStart(from + 12 * 3_600_000, i));
  const link = (shift: number) => `/admin/planning?du=${toParisInput(parisDayStart(from + 12 * 3_600_000, shift)).slice(0, 10)}`;
  const bar = (s: number, e: number) => {
    const left = Math.max(0, (s - from) / span) * 100;
    const right = Math.min(1, (e - from) / span) * 100;
    return { left: `${left}%`, width: `${Math.max(0.8, right - left)}%` };
  };
  const def = defaultPeriod(now);
  const upcomingBlocks = db.blocks.filter((b) => b.endUtc > now).sort((a, b) => a.startUtc - b.startUtc);

  return (
    <>
      <PageHeader title="Planning" subtitle={`${DAYS} jours à partir du ${dayFmt.format(new Date(from))}`}>
        <Link href={link(-DAYS)} className="btn btn-outline btn-sm">
          ← Précédent
        </Link>
        <Link href="/admin/planning" className="btn btn-outline btn-sm">
          Aujourd’hui
        </Link>
        <Link href={link(DAYS)} className="btn btn-outline btn-sm">
          Suivant →
        </Link>
      </PageHeader>

      <Panel>
        <div className="overflow-x-auto">
          <div className="min-w-[52rem]">
            <div className="ml-28 grid grid-cols-14 sm:ml-44 border-b border-line text-center text-[11px] font-semibold text-muted uppercase">
              {days.map((d) => (
                <div key={d} className={`py-2 ${d === parisDayStart(now) ? 'bg-lime text-ink' : ''}`}>
                  {dayFmt.format(new Date(d))}
                </div>
              ))}
            </div>
            {db.vehicles.map((v) => {
              const res = db.reservations.filter((r) => r.vehicleId === v.id && holdsSlot(r, now) && r.startUtc < to && r.endUtc > from);
              const blocks = db.blocks.filter((b) => b.vehicleId === v.id && b.startUtc < to && b.endUtc > from);
              return (
                <div key={v.id} className="flex items-center border-b border-line/70">
                  <div className="sticky left-0 z-10 w-28 shrink-0 self-stretch border-r border-line bg-white py-3 pr-2 text-xs leading-snug sm:w-44 sm:pr-3 sm:text-sm">
                    <span className="font-mono text-xs font-bold">{v.id}</span> <span className="font-semibold">{v.name}</span>
                    {v.status !== 'publie' && <span className="block text-xs text-muted">Brouillon</span>}
                  </div>
                  <div className="relative h-11 flex-1 bg-[repeating-linear-gradient(to_right,transparent,transparent_calc(100%/14-1px),var(--color-line)_calc(100%/14-1px),var(--color-line)_calc(100%/14))]">
                    {res.map((r) => (
                      <Link
                        key={r.id}
                        href={`/admin/reservations/${r.id}`}
                        style={bar(r.startUtc, r.endUtc)}
                        title={`${r.number} · ${r.customer.name} · ${fmtShortDateTime(r.startUtc)} → ${fmtShortDateTime(r.endUtc)}`}
                        className={`absolute top-1.5 h-8 overflow-hidden rounded-md px-2 text-xs leading-8 font-semibold whitespace-nowrap ${
                          r.status === 'attente_validation' || r.status === 'attente_paiement' ? 'bg-amber-200 text-amber-950' : r.status === 'en_cours' ? 'bg-sky-600 text-white' : 'bg-ink text-white'
                        }`}
                      >
                        {r.number.slice(-4)} {r.customer.name}
                      </Link>
                    ))}
                    {blocks.map((b) => (
                      <span
                        key={b.id}
                        style={bar(b.startUtc, b.endUtc)}
                        title={`Blocage : ${b.reason}`}
                        className="absolute top-1.5 h-8 overflow-hidden rounded-md bg-[repeating-linear-gradient(45deg,#fecaca,#fecaca_6px,#fee2e2_6px,#fee2e2_12px)] px-2 text-xs leading-8 font-semibold whitespace-nowrap text-red-900"
                      >
                        {b.reason}
                      </span>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
        <p className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted">
          <span><span className="mr-1.5 inline-block size-3 rounded-sm bg-amber-200 align-middle" />À valider</span>
          <span><span className="mr-1.5 inline-block size-3 rounded-sm bg-ink align-middle" />Confirmée</span>
          <span><span className="mr-1.5 inline-block size-3 rounded-sm bg-sky-600 align-middle" />En cours</span>
          <span><span className="mr-1.5 inline-block size-3 rounded-sm bg-red-200 align-middle" />Blocage manuel</span>
          <span>Temps de préparation entre deux locations : {db.settings.prepMinutes} min.</span>
        </p>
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
