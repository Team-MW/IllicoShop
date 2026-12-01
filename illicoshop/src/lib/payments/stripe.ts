import { createHmac, timingSafeEqual } from 'node:crypto';
import { ProviderError, type CheckoutParams, type CheckoutResult, type PaymentEvent, type PaymentProvider } from './types';

// Adaptateur Stripe via l'API REST (sans SDK). La carte est saisie chez Stripe
// (Checkout hébergé) : seuls les identifiants Stripe sont conservés.

const API = 'https://api.stripe.com/v1';

function encode(obj: Record<string, unknown>, prefix = ''): string[] {
  const out: string[] = [];
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined || v === null) continue;
    const key = prefix ? `${prefix}[${k}]` : k;
    if (typeof v === 'object') out.push(...encode(v as Record<string, unknown>, key));
    else out.push(`${encodeURIComponent(key)}=${encodeURIComponent(String(v))}`);
  }
  return out;
}

async function call(secretKey: string, method: 'GET' | 'POST', path: string, body?: Record<string, unknown>, idempotencyKey?: string) {
  let res: Response;
  try {
    res = await fetch(`${API}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${secretKey}`,
        ...(body ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}),
        ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
      },
      body: body ? encode(body).join('&') : undefined,
      cache: 'no-store',
    });
  } catch {
    throw new ProviderError('Le prestataire de paiement est injoignable. Réessayez dans un instant.');
  }
  const json = (await res.json().catch(() => null)) as any;
  if (!res.ok) throw new ProviderError(`Le prestataire de paiement a refusé l'opération : ${json?.error?.message ?? `HTTP ${res.status}`}`);
  return json;
}

export function stripeProvider(secretKey: string): PaymentProvider {
  return {
    name: 'stripe',
    async createCheckout(p: CheckoutParams): Promise<CheckoutResult> {
      const metadata = { recordId: p.recordId, kind: p.kind };
      const session = await call(
        secretKey,
        'POST',
        '/checkout/sessions',
        {
          mode: 'payment',
          // Carte bancaire uniquement : seul moyen compatible avec l'empreinte de caution, et pas de paiement différé.
          allowed_payment_method_types: { 0: 'card' },
          locale: 'fr',
          customer_email: p.customerEmail,
          // La page de paiement expire au bout de 31 minutes (minimum autorisé : 30), comme la retenue du créneau.
          expires_at: Math.floor(Date.now() / 1000) + 31 * 60,
          success_url: p.returnUrl,
          cancel_url: p.returnUrl,
          metadata,
          line_items: { 0: { quantity: 1, price_data: { currency: 'eur', unit_amount: p.amountCents, product_data: { name: p.label } } } },
          payment_intent_data: {
            metadata,
            // Caution : empreinte bancaire, l'argent est bloqué sans être prélevé.
            ...(p.kind === 'deposit' ? { capture_method: 'manual' } : {}),
          },
        },
        `checkout-${p.recordId}`,
      );
      return { sessionId: session.id, url: session.url };
    },
    async capture(pi, amountCents, key) {
      if (!pi) throw new ProviderError('Référence de paiement Stripe manquante.');
      await call(secretKey, 'POST', `/payment_intents/${pi}/capture`, { amount_to_capture: amountCents }, key);
    },
    async cancel(pi, key) {
      if (!pi) throw new ProviderError('Référence de paiement Stripe manquante.');
      await call(secretKey, 'POST', `/payment_intents/${pi}/cancel`, {}, key);
    },
    async refund(pi, amountCents, key) {
      if (!pi) throw new ProviderError('Référence de paiement Stripe manquante.');
      const refund = await call(secretKey, 'POST', '/refunds', { payment_intent: pi, amount: amountCents }, key);
      return { refundId: refund.id };
    },
    async syncSession(sessionId, kind) {
      const s = await call(secretKey, 'GET', `/checkout/sessions/${sessionId}?expand[]=payment_intent`);
      const pi = s.payment_intent;
      const base = { sessionId, paymentIntentId: pi?.id ?? null, recordId: s.metadata?.recordId ?? null };
      if (s.status === 'expired') return { ...base, id: `sync:${sessionId}:expired`, type: 'expired' };
      if (!pi) return null;
      if (pi.status === 'requires_capture') return { ...base, id: `sync:${sessionId}:authorized`, type: 'authorized', amountCents: pi.amount_capturable };
      if (pi.status === 'succeeded') return { ...base, id: `sync:${sessionId}:succeeded`, type: 'succeeded', amountCents: pi.amount_received };
      if (pi.status === 'canceled') return { ...base, id: `sync:${sessionId}:canceled`, type: 'canceled' };
      void kind;
      return null;
    },
  };
}

/** Vérifie la signature HMAC SHA-256 d'un webhook Stripe (tolérance : 5 minutes). */
export function verifyStripeSignature(payload: string, header: string | null, secret: string, nowMs = Date.now()): boolean {
  if (!header) return false;
  let timestamp = '';
  const signatures: string[] = [];
  for (const part of header.split(',')) {
    const [k, v] = part.split('=');
    if (k === 't') timestamp = v;
    if (k === 'v1' && v) signatures.push(v);
  }
  if (!/^\d+$/.test(timestamp) || !signatures.length) return false;
  if (Math.abs(nowMs / 1000 - Number(timestamp)) > 300) return false;
  const expected = Buffer.from(createHmac('sha256', secret).update(`${timestamp}.${payload}`).digest('hex'));
  return signatures.some((sig) => {
    const given = Buffer.from(sig);
    return given.length === expected.length && timingSafeEqual(given, expected);
  });
}

export function signStripePayload(payload: string, secret: string, timestampSec: number): string {
  return `t=${timestampSec},v1=${createHmac('sha256', secret).update(`${timestampSec}.${payload}`).digest('hex')}`;
}

/** Convertit un événement Stripe en événement interne normalisé (ou `null` s'il est ignoré). */
export function normalizeStripeEvent(evt: any): PaymentEvent | null {
  const o = evt?.data?.object;
  if (!evt?.id || !o) return null;
  const meta = o.metadata ?? {};
  const pi = (v: unknown) => (typeof v === 'string' ? v : ((v as any)?.id ?? null));
  switch (evt.type) {
    case 'checkout.session.completed': {
      const base = { id: evt.id, sessionId: o.id, paymentIntentId: pi(o.payment_intent), recordId: meta.recordId ?? null };
      if (meta.kind === 'deposit') return { ...base, type: 'authorized', amountCents: o.amount_total };
      if (o.payment_status === 'paid') return { ...base, type: 'succeeded', amountCents: o.amount_total };
      return null;
    }
    case 'checkout.session.expired':
      return { id: evt.id, type: 'expired', sessionId: o.id, recordId: meta.recordId ?? null };
    case 'payment_intent.succeeded':
      return { id: evt.id, type: 'succeeded', paymentIntentId: o.id, recordId: meta.recordId ?? null, amountCents: o.amount_received };
    case 'payment_intent.payment_failed':
      return { id: evt.id, type: 'failed', paymentIntentId: o.id, recordId: meta.recordId ?? null };
    case 'payment_intent.amount_capturable_updated':
      return { id: evt.id, type: 'authorized', paymentIntentId: o.id, recordId: meta.recordId ?? null, amountCents: o.amount_capturable };
    case 'payment_intent.canceled':
      return { id: evt.id, type: 'canceled', paymentIntentId: o.id, recordId: meta.recordId ?? null };
    case 'charge.refunded':
      return { id: evt.id, type: 'refunded', paymentIntentId: pi(o.payment_intent), amountCents: o.amount_refunded };
    default:
      return null;
  }
}
