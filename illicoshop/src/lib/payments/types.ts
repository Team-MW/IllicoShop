export interface CheckoutParams {
  kind: 'payment' | 'deposit';
  recordId: string;
  amountCents: number;
  label: string;
  customerEmail: string;
  returnUrl: string; // page de retour : interroge le serveur, ne fait jamais foi seule
}

export interface CheckoutResult {
  sessionId: string;
  url: string;
}

/** Événement interne normalisé, appliqué par `applyPaymentEvent`. */
export interface PaymentEvent {
  id: string;
  type: 'succeeded' | 'authorized' | 'failed' | 'expired' | 'canceled' | 'refunded';
  recordId?: string | null;
  sessionId?: string | null;
  paymentIntentId?: string | null;
  amountCents?: number | null;
}

export interface PaymentProvider {
  name: 'stripe' | 'simulation';
  createCheckout(p: CheckoutParams): Promise<CheckoutResult>;
  capture(paymentIntentId: string | null, amountCents: number, idempotencyKey: string): Promise<void>;
  cancel(paymentIntentId: string | null, idempotencyKey: string): Promise<void>;
  refund(paymentIntentId: string | null, amountCents: number, idempotencyKey: string): Promise<{ refundId: string }>;
  /** État réel d'une session, pour rattraper un webhook manqué. */
  syncSession(sessionId: string, kind: 'payment' | 'deposit'): Promise<PaymentEvent | null>;
}

export class ProviderError extends Error {}
