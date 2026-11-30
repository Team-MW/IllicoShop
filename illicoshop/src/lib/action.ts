import { unstable_rethrow } from 'next/navigation';
import { ProviderError } from './payments/types';
import { AppError } from './types';

export interface ActionState {
  ok: boolean;
  message: string;
  ts: number;
}

export const IDLE: ActionState = { ok: true, message: '', ts: 0 };

/** Transforme une erreur en message lisible ; les erreurs internes ne fuient jamais vers le client. */
export function failure(e: unknown): ActionState {
  unstable_rethrow(e); // laisse passer redirect() / notFound()
  if (e instanceof AppError || e instanceof ProviderError) return { ok: false, message: e.message, ts: Date.now() };
  console.error(e);
  return { ok: false, message: 'Erreur interne. Réessayez dans un instant.', ts: Date.now() };
}

export const success = (message = 'Enregistré.'): ActionState => ({ ok: true, message, ts: Date.now() });
