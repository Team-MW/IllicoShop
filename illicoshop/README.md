# IllicoShop

Location de véhicules utilitaires (fourgons, camions avec hayon, remorques) — agence du 3 rue Émile Baudot, 31770 Colomiers.

Application **Next.js 16** (App Router, React 19, TypeScript, Tailwind CSS 4) : site client, réservation, paiement et caution, espace agence.

## Démarrer

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # 12 tests (règles métier + paiement/caution)
npm run build && npm start
```

Node.js 20.9 ou plus récent. La base (`data/db.json`) est créée au premier lancement.

En mode démo, l'espace agence est sur `/admin` avec le compte `admin@illicoshop.local` / `illico-demo-2026`.

## Modes

| `APP_MODE` | Comportement |
|---|---|
| `demo` (défaut) | Compte admin de démo. Sans clé Stripe, paiements et cautions passent par une **page de simulation**, signalée par un bandeau. |
| `production` | Le serveur **refuse de démarrer** s'il manque `ADMIN_EMAIL`, `ADMIN_PASSWORD` (12 caractères min.), `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` ou `PUBLIC_URL`. Aucune simulation possible, pas de compte de démo. |

Autres variables : `PORT`, `DATA_DIR` (dossier de la base), `PUBLIC_URL` (retours de paiement). Voir `.env.example`. Les secrets restent dans l'environnement, jamais dans le dépôt.

## Hébergement

La base est un fichier JSON : il faut un **disque persistant** (VPS, Render avec disque, Docker avec volume…).

Sur un hébergement serverless comme **Vercel**, le disque est en lecture seule : l'application se replie sur `/tmp` pour que la démonstration fonctionne, mais les données ne sont **ni durables ni partagées entre instances** (un bandeau rouge le rappelle dans l'espace agence). Le mode `production` y est refusé tant qu'une base de données durable n'est pas branchée.

## Stripe

- Checkout hébergé : la carte est saisie chez Stripe. Seuls les identifiants Stripe (session, PaymentIntent, remboursement) sont conservés.
- Caution : `capture_method=manual` (empreinte), encaissable ou libérable depuis l'espace agence.
- Webhook : `POST /api/v1/webhooks/payments`, signature HMAC SHA-256 vérifiée (tolérance 5 min), événements dédoublonnés.
- Événements à activer : `checkout.session.completed`, `checkout.session.expired`, `payment_intent.succeeded`, `payment_intent.payment_failed`, `payment_intent.amount_capturable_updated`, `payment_intent.canceled`, `charge.refunded`.

> L'adaptateur Stripe n'a **pas encore été testé avec un vrai compte** (aucune clé de test fournie). Tout le parcours est validé en simulation ; la signature et la conversion des événements sont couvertes par les tests.

## Structure

```
src/
  proxy.ts                 CSP stricte avec nonce par requête
  instrumentation.ts       contrôle de la configuration au démarrage
  lib/
    time.ts                Europe/Paris, heure d'été/hiver
    pricing.ts             jours facturables, devis (centimes entiers)
    availability.ts        conflits de planning, intervalles [début, fin)
    finance.ts             totaux, état des cautions, blocages au départ
    services.ts            toute la logique métier + audit
    db.ts                  base JSON, écriture atomique, transactions synchrones
    auth.ts                sessions, rôles (chauffeur < agent < responsable < admin)
    payments/              adaptateurs Stripe (REST, sans SDK) et simulation
  app/
    (site)/                site client : accueil, catalogue, fiche, réservation, suivi, paiement…
    admin/                 espace agence
    api/v1/webhooks/       webhook de paiement
tests/                     node:test (via tsx)
```

## Règles tenues par le code

- Rien n'est inventé : téléphone, e-mail, horaires, SIRET, cautions et caractéristiques inconnus valent `null` et s'affichent « à confirmer » ; tout se renseigne dans l'espace agence.
- Une caution inconnue n'est jamais remplacée par 0, et une caution n'est jamais du chiffre d'affaires.
- Les véhicules proposés restent en brouillon : invisibles, non réservables, non publiables tant qu'ils ne sont pas confirmés.
- Montants en centimes entiers ; prix figés à la réservation.
- Réservation atomique (pas de double réservation) et idempotente (double clic sans effet).
- Le client accède à son dossier uniquement par un jeton secret aléatoire.
- Permissions vérifiées côté serveur à chaque page et à chaque action ; actions sensibles tracées dans le journal d'audit.
- Jamais de numéro de carte, de CVV ni de photo de carte : au TPE, seuls la référence du ticket et les 4 derniers chiffres sont notés.

## Sécurité

Cookie de session `HttpOnly` + `SameSite=Strict` (seul le hachage du jeton est stocké), mots de passe scrypt avec sel, limitation des essais de connexion, CSP avec nonce, `X-Frame-Options`, `nosniff`, `Referrer-Policy: no-referrer` (le jeton de suivi ne fuit pas). Les modifications passent par des Server Actions : POST uniquement, avec contrôle d'origine intégré à Next.js — c'est ce qui remplace l'en-tête `X-CSRF-Token` de l'ancienne API.

## Reste à faire

Comptes clients et documents (étape 3), contrat PDF et signature (5), états des lieux avec photos (6), missions chauffeur (7), notifications e-mail/SMS, service worker hors ligne. Informations à obtenir de l'agence : téléphone, e-mail, horaires, SIRET, cautions, base TVA, modèle exact du Fiat, tarifs des options, clés Stripe de test.
