# Préproduction sur Vercel + Neon

Solution provisoire, avant l'hébergement définitif. **Préproduction à accès restreint uniquement** :
l'audit de sécurité N2 (ADR-001, étape 6) n'est pas fait, aucune donnée réelle n'y entre.

## Architecture

| Élément | Service | Réglage |
|---|---|---|
| Application Next.js | Vercel, projet `pressigo`, région `fra1` (Francfort) | `vercel.json` |
| Base PostgreSQL | Neon via l'intégration Vercel, ressource `pressigo-preprod`, région `fra1` (AWS `eu-central-1`) | même zone que les fonctions |
| Photos d'incident | Vercel Blob, store `pressigo-photos`, **privé**, région `fra1` | servies uniquement par `/api/photos/incidents/[id]` ; l'URL Blob directe répond 403 |
| Accès | Déploiements *preview* uniquement | protégés par l'authentification Vercel (membres de l'équipe) |

Base, store et secret ne sont reliés qu'à l'environnement **Preview** : un déploiement de production
échoue au build (`DATABASE_URL manquante`), ce qui empêche toute mise en ligne publique par erreur.

## Variables d'environnement (projet Vercel, environnement Preview)

| Variable | Valeur |
|---|---|
| `DATABASE_URL` | posée par l'intégration Neon : adresse **avec** `-pooler`, `sslmode=require` |
| `DATABASE_URL_UNPOOLED` | posée par l'intégration : adresse directe, pour migrations et seed depuis le poste |
| `BETTER_AUTH_SECRET` | secret propre à cet environnement, marqué *Sensitive* |
| `BETTER_AUTH_URL` | ne pas définir en preview (adresse du déploiement, via `VERCEL_URL`) |
| `BLOB_READ_WRITE_TOKEN` | posée par Vercel en reliant le store Blob |
| `TRUSTED_PROXIES` | ne pas définir : Vercel réécrit `X-Forwarded-For` avec la seule IP du visiteur |

L'intégration Neon ajoute d'autres variables (`PG*`, `POSTGRES_*`, `NEON_*`, `AWS_*`) que l'application n'utilise pas.

## Pièges rencontrés

- **`vercel deploy` n'applique pas `.gitignore`.** Le fichier `.vercelignore` exclut `.env` (secrets
  locaux, et `BETTER_AUTH_URL=localhost` qui casserait la connexion), `stockage/` (photos locales) et `.claude/`.
  Ne jamais le supprimer.
- **Sans `--target preview`, le CLI déploie en production** sur ce projet. Toujours passer la cible.
- **Ne pas laisser le CLI écrire les variables dans `.env.local`** (`--no-env-pull` à l'installation,
  `vercel env pull` vers un fichier hors du projet) : `.env.local` l'emporte sur `.env` et le dev local
  partirait sur Neon.
- `vercel link` et `vercel blob create-store` ajoutent `.env*` à la fin de `.gitignore`, ce qui ré-ignore
  `.env.example` : retirer cette ligne.
- `vercel curl` crée de lui-même un secret *Protection Bypass for Automation* sur le projet : le révoquer
  après usage (voir « Vérifier »).
- **Sous Git Bash, `vercel api /v1/...` échoue** (« Invalid arguments. Use an API path starting with / ») :
  MSYS convertit `/v1/...` en chemin Windows. Préfixer `MSYS_NO_PATHCONV=1`, ou lancer depuis PowerShell.
- Le mot de passe des comptes de démonstration sur Neon n'est **pas** celui de la base locale : il a été
  affiché une seule fois au seed. Pour tester les écrans connectés, il faut celui de l'équipe.

## Première mise en place (faite le 16/12/2026)

```
vercel project add pressigo
vercel link --yes --project pressigo
vercel integration add neon --name pressigo-preprod -m region=fra1 -m auth=false --plan free_v3 -e preview --no-env-pull
vercel env pull <fichier hors projet> --environment preview     # pour récupérer DATABASE_URL_UNPOOLED
$env:DATABASE_URL = "<DATABASE_URL_UNPOOLED>"; npx drizzle-kit migrate
$env:DATABASE_URL = "<DATABASE_URL_UNPOOLED>"; npx tsx scripts/seed.ts   # mot de passe de démo affiché une fois
vercel blob create-store pressigo-photos --access private --region fra1 --yes --environment preview
# secret généré et passé par stdin, jamais en argument :
node -e "process.stdout.write(require('crypto').randomBytes(32).toString('base64url'))" | vercel env add BETTER_AUTH_SECRET preview --sensitive --yes
vercel deploy --target preview
```

Supprimer ensuite le fichier tiré par `vercel env pull`.

## Déploiement continu (en place depuis le 29/12/2026)

| Événement | Ce qui se passe |
|---|---|
| push sur n'importe quelle branche, pull request | GitHub Actions « Contrôles » : types, lint, migrations + tests sur une base PostgreSQL jetable, build |
| push sur une branche autre que `main` | Vercel construit une **preview** (protégée par l'authentification Vercel) |
| push sur `main` | **aucun déploiement** (`git.deploymentEnabled.main = false` dans `vercel.json`) tant que l'hébergement définitif n'est pas décidé |
| changement de schéma | **jamais automatique** : Actions > « Migrer la préprod » > *Run workflow*, taper `MIGRER` |

Le dépôt est relié au projet Vercel (`vercel git connect`). Le workflow de migration lit le secret
`NEON_DATABASE_URL_UNPOOLED` de l'environnement GitHub **preprod** (Settings > Environments) :
l'adresse Neon directe, sans `-pooler`. On peut y exiger une approbation avant chaque exécution.
Le workflow refuse une adresse vide, une adresse `-pooler` ou une cible qui n'est pas Neon.

Ordre à respecter quand une branche change le schéma : fusion relue → « Migrer la préprod » → push
(ou redéploiement) de la preview. Une preview dont le code attend des colonnes absentes échoue à l'exécution.

## Chaque mise à jour

1. Pousser la branche : les contrôles et la preview partent seuls.
2. Si le schéma a changé : workflow « Migrer la préprod ».
3. Vérifier (ci-dessous). Le déploiement manuel `vercel deploy --target preview` reste possible.

## Vérifier

- Accès anonyme à l'URL : `302` vers `vercel.com/sso-api` (protection active).
- Connexion, une commande de bout en bout, une photo d'incident (200 pour l'atelier et le partenaire
  propriétaire, 404 pour un autre partenaire et sans session), en-têtes de sécurité.
- Pour tester hors navigateur connecté à Vercel, un secret de contournement est nécessaire : le révoquer ensuite
  ```
  echo '{"generate":{"note":"<motif>"}}' | MSYS_NO_PATHCONV=1 vercel api /v1/projects/<projectId>/protection-bypass -X PATCH --input -
  echo '{"revoke":{"secret":"<secret>","regenerate":false}}' | MSYS_NO_PATHCONV=1 vercel api /v1/projects/<projectId>/protection-bypass -X PATCH --input -
  ```

## Avant toute ouverture au public

- Audit N2 complet (SEC-003 à SEC-006, blocage de compte, EXIF côté serveur).
- Comptes de démonstration supprimés, vrais comptes créés par l'administrateur.
- Domaine définitif, `BETTER_AUTH_URL` explicite, variables posées pour *Production*,
  sauvegardes Neon vérifiées (restauration testée).
