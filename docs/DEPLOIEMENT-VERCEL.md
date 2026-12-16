# Préproduction sur Vercel + Neon

Solution provisoire, avant l'hébergement définitif. **Préproduction à accès restreint uniquement** :
l'audit de sécurité N2 (ADR-001, étape 6) n'est pas fait, aucune donnée réelle n'y entre.

## Architecture

| Élément | Service | Réglage |
|---|---|---|
| Application Next.js | Vercel, région `fra1` (Francfort) | `vercel.json` |
| Base PostgreSQL | Neon, région AWS `eu-central-1` (Francfort) | même zone que les fonctions : latence minimale |
| Photos d'incident | Vercel Blob, store **privé** | servies uniquement par `/api/photos/incidents/[id]` |
| Accès | Déploiements *preview* | protégés par l'authentification Vercel (membres de l'équipe) |

## Variables d'environnement (projet Vercel, environnement Preview)

| Variable | Valeur |
|---|---|
| `DATABASE_URL` | adresse Neon **avec** `-pooler`, `sslmode=require` |
| `BETTER_AUTH_SECRET` | secret propre à cet environnement, généré pour lui |
| `BETTER_AUTH_URL` | ne pas définir en preview (adresse du déploiement, via `VERCEL_URL`) |
| `BLOB_READ_WRITE_TOKEN` | ajouté par Vercel en reliant le store Blob |
| `TRUSTED_PROXIES` | ne pas définir : Vercel réécrit `X-Forwarded-For` avec la seule IP du visiteur |

## Première mise en place

1. Créer la base Neon (région `eu-central-1`) et noter les deux adresses : directe et `-pooler`.
2. Depuis le poste, avec l'adresse **directe** :
   ```
   $env:DATABASE_URL = "<adresse directe Neon>"; npm run db:migrate
   $env:DATABASE_URL = "<adresse directe Neon>"; npm run db:seed   # mot de passe de démo affiché une fois
   ```
3. `vercel link`, puis définir les variables ci-dessus pour l'environnement *Preview*.
4. Créer un store Blob **privé** et le relier au projet.
5. `vercel deploy` (sans `--prod`) : l'URL obtenue est protégée par l'authentification Vercel.

## Chaque mise à jour

1. Tests, tsc et lint au vert ; migrations appliquées sur Neon si le schéma a changé (étape 2).
2. `vercel deploy`.
3. Vérifier : connexion, une commande de bout en bout, une photo d'incident, les en-têtes de sécurité.

## Avant toute ouverture au public

- Audit N2 complet (SEC-003 à SEC-006, blocage de compte, EXIF côté serveur).
- Comptes de démonstration supprimés, vrais comptes créés par l'administrateur.
- Domaine définitif, `BETTER_AUTH_URL` explicite, sauvegardes Neon vérifiées (restauration testée).
