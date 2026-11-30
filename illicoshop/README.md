# IllicoShop

Location de véhicules utilitaires (fourgons, camions avec hayon, remorques) — agence du 3 rue Émile Baudot, 31770 Colomiers.

Application **Next.js 16** (App Router, React 19, TypeScript, Tailwind CSS 4) : site client, réservation, paiement et caution, espace agence.

## Démarrer

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # 16 tests (règles métier, paiement/caution, dossier client, stockage)
npm run test:supabase   # 5 tests contre le vrai projet Supabase (.env.local requis)
npm run build && npm start
```

Node.js 20.9 ou plus récent. La base (`data/db.json`) est créée au premier lancement.

En mode démo, l'espace agence est sur `/admin` avec le compte `admin@illicoshop.local` / `illico-demo-2026`.

## Modes

| `APP_MODE` | Comportement |
|---|---|
| `demo` (défaut) | Compte admin de démo. Sans clé Stripe, paiements et cautions passent par une **page de simulation**, signalée par un bandeau. |
| `production` | Le serveur **refuse de démarrer** s'il manque `ADMIN_EMAIL`, `ADMIN_PASSWORD` (12 caractères min.), `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` ou `PUBLIC_URL`. Aucune simulation possible, pas de compte de démo. |

Dès que le site est en ligne, définissez `ADMIN_EMAIL` et `ADMIN_PASSWORD` (12 caractères min.) même en mode démo : ce compte **remplace** le compte de démonstration, dont les identifiants sont publics. Un bandeau rouge le rappelle dans l'espace agence tant que ce n'est pas fait.

Autres variables : `PORT`, `DATA_DIR` (dossier de la base), `PUBLIC_URL` (retours de paiement). Voir `.env.example`. Les secrets restent dans l'environnement, jamais dans le dépôt.

## Données : fichier local ou Supabase

| Configuration | Où vont les données |
|---|---|
| Rien (défaut) | Fichier `data/db.json` + dossier `data/documents/` : développement, ou serveur avec disque persistant. |
| `SUPABASE_URL` + `SUPABASE_SECRET_KEY` | **Supabase** : base dans un bucket privé versionné, pièces clients dans un autre bucket privé. Aucun SQL requis. Convient à Vercel. |
| + `SUPABASE_STATE=table` | Base dans la table Postgres `illico_state` (après `db/001_etat_application.sql`), consultable en SQL via les vues de `db/003`. |

Dans les deux modes Supabase, une écriture n'est acceptée que si personne n'a écrit entre-temps (compare-and-swap) : deux serveurs ne peuvent pas créer une double réservation. Voir `db/README.md`.

La clé secrète Supabase reste côté serveur (`.env.local`, non versionné, ou variables d'environnement de l'hébergeur).

Sur Vercel **sans** Supabase, le disque est en lecture seule : l'application se replie sur `/tmp` (données non conservées, bandeau rouge dans l'espace agence) et le mode `production` est refusé.

## Stripe

- Checkout hébergé : la carte est saisie chez Stripe. Seuls les identifiants Stripe (session, PaymentIntent, remboursement) sont conservés.
- Caution : `capture_method=manual` (empreinte), encaissable ou libérable depuis l'espace agence.
- Webhook : `POST /api/v1/webhooks/payments`, signature HMAC SHA-256 vérifiée (tolérance 5 min), événements dédoublonnés.
- Événements à activer : `checkout.session.completed`, `checkout.session.expired`, `payment_intent.succeeded`, `payment_intent.payment_failed`, `payment_intent.amount_capturable_updated`, `payment_intent.canceled`, `charge.refunded`.

> Validé en mode test avec un vrai compte Stripe : paiement par carte sur la page hébergée, empreinte de caution, encaissement partiel, remboursement, libération, et rejeu des vrais événements Stripe sur le webhook. Seule la carte bancaire est proposée (`allowed_payment_method_types`).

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

## Connexion de l'espace agence : locale ou Clerk

| Configuration | Connexion |
|---|---|
| Rien (défaut) | Comptes locaux (e-mail + mot de passe hachés dans la base), gérés dans « Utilisateurs ». |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` + `CLERK_SECRET_KEY` | **Clerk** : page de connexion, mots de passe et sécurité des comptes gérés par Clerk. Aucun compte local, compte de démo supprimé. |

Avec Clerk :

- le rôle (chauffeur < agent < responsable < administrateur) est rangé dans les métadonnées publiques du compte Clerk, modifiables uniquement côté serveur, et **revérifié à chaque page et à chaque action** ;
- un compte sans rôle n'a accès à rien (page « Compte en attente ») ;
- `ADMIN_EMAIL` désigne le premier administrateur : une fois son adresse vérifiée par Clerk, il reçoit le rôle administrateur à sa première connexion, puis attribue les rôles dans « Utilisateurs » ;
- Clerk n'est chargé que sous `/admin` : le site public n'embarque aucun script de connexion et garde la CSP la plus stricte ;
- à faire dans le tableau de bord Clerk : fermer les inscriptions publiques (mode restreint), et prévoir un domaine à soi pour une instance de production (impossible sur `*.vercel.app`).

## Sécurité

Cookie de session `HttpOnly` + `SameSite=Strict` (seul le hachage du jeton est stocké), mots de passe scrypt avec sel, limitation des essais de connexion, CSP avec nonce, `X-Frame-Options`, `nosniff`, `Referrer-Policy: no-referrer` (le jeton de suivi ne fuit pas). Les modifications passent par des Server Actions : POST uniquement, avec contrôle d'origine intégré à Next.js — c'est ce qui remplace l'en-tête `X-CSRF-Token` de l'ancienne API.

## Reste à faire

Espace client et dépôt de documents par le client (étape 3 : seul le dépôt par l'agence est fait), signature électronique du contrat (5 : le contrat est imprimable et la signature papier est attestée par l'agence), états des lieux avec photos (6), missions chauffeur (7), notifications e-mail/SMS, service worker hors ligne. Informations à obtenir de l'agence : téléphone, e-mail, horaires, SIRET, cautions, base TVA, modèle exact du Fiat, tarifs des options, clés Stripe de test.
