import { getConfig, paymentProviderName } from '../config';
import { simulationProvider } from './simulation';
import { stripeProvider } from './stripe';
import type { PaymentProvider } from './types';

export function getProvider(): PaymentProvider {
  const cfg = getConfig();
  return paymentProviderName(cfg) === 'stripe' ? stripeProvider(cfg.stripeSecretKey!) : simulationProvider;
}

export * from './types';
