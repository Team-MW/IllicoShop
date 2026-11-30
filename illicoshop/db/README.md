# Scripts SQL pour Supabase

À exécuter dans **Supabase > SQL Editor**, dans l'ordre. Tous peuvent être relancés sans risque.

| Fichier | Rôle | Obligatoire ? |
|---|---|---|
| `001_etat_application.sql` | Crée la table `illico_state` (base de l'application, protégée par RLS). | Seulement pour le mode « table SQL » |
| `002_stockage_prive.sql` | Crée / verrouille en privé les espaces de fichiers (pièces clients, sauvegardes). | Recommandé |
| `003_vues_consultation.sql` | Vues en lecture seule : `v_reservations`, `v_paiements`, `v_cautions`, `v_vehicules`, `v_audit`. | Facultatif (après 001) |

## Deux façons d'enregistrer les données

L'application fonctionne **sans aucun SQL** : par défaut elle range sa base dans le stockage Supabase (bucket privé `illicoshop-state`, un fichier par version).

Pour consulter les données en SQL, passez en mode table :

1. exécutez `001`, puis `003` ;
2. ajoutez `SUPABASE_STATE=table` aux variables d'environnement (`.env.local` et Vercel) ;
3. redémarrez : les données existantes sont recopiées dans la table au premier démarrage.

Dans les deux modes, deux serveurs ne peuvent pas s'écraser : une écriture n'est acceptée que si personne n'a écrit entre-temps.

## Sécurité

- La clé **secrète** (`sb_secret_…`) reste côté serveur : `.env.local` (non versionné) et variables Vercel. Jamais dans le code ni dans le navigateur.
- La clé publique (`sb_publishable_…`) n'est pas utilisée par l'application et ne donne accès à rien : RLS sans règle sur la table, buckets privés.
