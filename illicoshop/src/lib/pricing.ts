import { AppError, type Quote, type QuoteLine, type RentalOption, type Vehicle } from './types';
import { DAY, parisWallClockMs } from './time';

/**
 * Jours facturables : chaque tranche de 24 h commencée est due, 1 jour minimum.
 * La durée est comptée en heure locale de Paris : une location « samedi 10 h →
 * dimanche 10 h » reste 1 jour même la nuit du changement d'heure.
 */
export function billableDays(startUtc: number, endUtc: number): number {
  const duration = parisWallClockMs(endUtc) - parisWallClockMs(startUtc);
  return Math.max(1, Math.ceil(duration / DAY));
}

export function computeQuote(
  vehicle: Pick<Vehicle, 'pricePerDayCents' | 'depositCents' | 'includedKmPerDay' | 'extraKmCents'>,
  startUtc: number,
  endUtc: number,
  options: RentalOption[] = [],
): Quote {
  if (vehicle.pricePerDayCents === null) throw new AppError('Tarif non défini pour ce véhicule.');
  if (!Number.isInteger(vehicle.pricePerDayCents) || vehicle.pricePerDayCents < 0) throw new AppError('Tarif invalide.');
  const days = billableDays(startUtc, endUtc);
  const rentalCents = vehicle.pricePerDayCents * days;
  const lines: QuoteLine[] = options.map((o) => {
    if (o.priceCents === null) throw new AppError(`L'option « ${o.label} » n'a pas de tarif.`);
    return {
      optionId: o.id,
      label: o.label,
      mode: o.mode,
      unitCents: o.priceCents,
      totalCents: o.mode === 'jour' ? o.priceCents * days : o.priceCents,
    };
  });
  const optionsCents = lines.reduce((s, l) => s + l.totalCents, 0);
  return {
    days,
    pricePerDayCents: vehicle.pricePerDayCents,
    rentalCents,
    lines,
    optionsCents,
    totalCents: rentalCents + optionsCents,
    depositCents: vehicle.depositCents,
    depositUnknown: vehicle.depositCents === null,
    includedKm: vehicle.includedKmPerDay === null ? null : vehicle.includedKmPerDay * days,
    extraKmCents: vehicle.extraKmCents,
    ttcHypothesis: true,
  };
}

/** Montant d'un acompte : pourcentage du total, arrondi au centime supérieur. */
export function advanceAmount(totalCents: number, percent: number): number {
  return Math.min(totalCents, Math.ceil((totalCents * percent) / 100));
}
