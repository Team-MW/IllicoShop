import { getConfig } from '@/lib/config';
import { normalizeStripeEvent, verifyStripeSignature } from '@/lib/payments/stripe';
import { applyPaymentEvent } from '@/lib/services';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/**
 * Webhook Stripe. La signature HMAC est vérifiée sur le corps brut ; un événement
 * rejoué n'est appliqué qu'une fois (dédoublonnage par identifiant).
 */
export async function POST(request: Request) {
  const secret = getConfig().stripeWebhookSecret;
  if (!secret) return Response.json({ error: 'Webhook non configuré.' }, { status: 503 });
  const payload = await request.text();
  if (payload.length > 1_000_000) return Response.json({ error: 'Corps trop volumineux.' }, { status: 413 });
  if (!verifyStripeSignature(payload, request.headers.get('stripe-signature'), secret)) {
    return Response.json({ error: 'Signature invalide.' }, { status: 400 });
  }
  let raw: unknown;
  try {
    raw = JSON.parse(payload);
  } catch {
    return Response.json({ error: 'JSON invalide.' }, { status: 400 });
  }
  const evt = normalizeStripeEvent(raw);
  const result = evt ? await applyPaymentEvent(evt) : 'ignored';
  return Response.json({ received: true, result });
}
