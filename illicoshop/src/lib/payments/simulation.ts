import { getStore, newId } from '../db';
import type { PaymentProvider } from './types';

// Adaptateur de simulation : DÉMO UNIQUEMENT. Aucun mouvement d'argent réel.
// Il n'est jamais instancié en production (voir `paymentProviderName`).

export const simulationProvider: PaymentProvider = {
  name: 'simulation',
  async createCheckout(p) {
    const id = newId('sim');
    await getStore().tx((db) => {
      db.simSessions.push({ id, kind: p.kind, recordId: p.recordId, amountCents: p.amountCents, status: 'open', returnUrl: p.returnUrl });
      if (db.simSessions.length > 500) db.simSessions.splice(0, db.simSessions.length - 500);
    });
    return { sessionId: id, url: `/paiement/simulation/${id}` };
  },
  async capture() {},
  async cancel() {},
  async refund() {
    return { refundId: newId('simrf') };
  },
  async syncSession() {
    return null;
  },
};
