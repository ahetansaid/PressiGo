# ADR-001 — Architecture de PressiGo (V1)

Statut : **accepté** · 2 décembre 2026
Produit : **PressiGo** (Pressing + Go) — « Votre pressing, mieux organisé. »
Références : `cahier-des-charges/Pressing_Document_Projet.docx` v1.0 · prototype `maquettes/02-prototype-fusion.html`

## 1. Décisions déjà prises (ne pas re-discuter)

| Sujet | Décision |
|---|---|
| Stack | **Next.js (App Router) + PostgreSQL**, une seule application (le Spring Boot du document projet est abandonné) |
| Réseau | Application **toujours en ligne** : pas de mode hors ligne côté partenaire |
| Design | Direction **Fusion** : structure Coton, titres d'accueil Instrument Serif, mode nuit Vapeur. Indigo = action, émeraude = réussite |
| Accessibilité | Référentiel national UX/UI 2026 : WCAG 2.2 AA minimum |
| Page d'accueil publique | **Une landing page soignée** présente PressiGo avant la connexion (proposition de valeur, les 4 profils, le circuit tracé, appel à l'action) |
| Animations | **Framer Motion** (paquet `motion`, import `motion/react`) : entrées au défilement, transitions d'étapes, micro-interactions des boutons. Toujours désactivées si `prefers-reduced-motion` ; uniquement `transform` et `opacity` |
| Illustrations | Photos **Pexels** (licence libre, usage commercial autorisé, attribution appréciée). Téléchargées et **auto-hébergées** (`public/images/`), optimisées via `next/image`, jamais liées directement au site Pexels ; un fichier `CREDITS.md` liste photographe et lien de chaque image. Pas de personne identifiable mise en scène de façon trompeuse ; textes alternatifs en français |

## 2. Choix techniques

| Couche | Choix | Pourquoi |
|---|---|---|
| Framework | Next.js 16, App Router, Server Components, Server Actions | un seul déploiement pour les 4 espaces ; la logique métier reste côté serveur |
| Langage | TypeScript strict | les états de commande et les montants sont typés de bout en bout |
| Base | PostgreSQL 18 | contraintes, `CHECK`, triggers (journal en ajout seul), JSONB |
| Accès aux données | **Drizzle ORM** + `pg` + drizzle-kit | SQL explicite, migrations versionnées et relisibles, SQL brut possible pour les triggers |
| Validation | Zod | même schéma pour les formulaires et les Server Actions |
| Style | Tailwind CSS v4, jetons Fusion dans `@theme`, thème sombre par `data-theme` | reprend 1:1 le prototype |
| Polices | `next/font` : Geist, Geist Mono, Instrument Serif | auto-hébergées, pas d'appel à Google en production |
| Tests | Vitest | machine à états et calculs testés sans base |
| Authentification | **à trancher à l'étape 2** (Better Auth recommandé : téléphone + mot de passe, sessions en base, adaptateur Drizzle) | ne pas écrire son propre système de sessions |
| Notifications | V1 : table `notifications` + rafraîchissement ; temps réel par SSE + `LISTEN/NOTIFY` ensuite | WhatsApp/SMS en V2 via une file de messages |
| Photos d'incident | stockage **hors racine web** (disque privé puis S3/MinIO), servies par une route authentifiée | règle Drwintech sur les uploads |

## 3. Modèle de données

Principes :
- **`pressing_id` sur toutes les entités métier** dès la V1 : le passage au multi-pressing (V3) ne demande pas de refonte.
- **Montants en entiers, en francs CFA** (pas de décimales, pas de flottants).
- **Instantané des prix** sur chaque ligne de commande : modifier le catalogue ne change pas les commandes passées.
- **Pièces individuelles** (`pieces`) : chaque article physique reçoit une étiquette (`ET-0139-01`). C'est l'unité des contrôles contradictoires et des incidents.
- **Historique et journal en ajout seul** : un trigger PostgreSQL refuse `UPDATE` et `DELETE` sur `evenements_commande` et `journal_audit`.

```
pressings ─┬─ utilisateurs (rôle : admin | partenaire | blanchisseur | gestionnaire)
           ├─ articles_catalogue (prix_client, prix_pressing)
           ├─ clients ── (partenaire)
           ├─ commandes ─┬─ lignes_commande ── pieces (étiquettes)
           │             ├─ controles (réception | remise) ── controle_pieces (conforme | écart)
           │             ├─ evenements_commande (historique, ajout seul)
           │             └─ incidents
           ├─ paiements ── paiement_commandes (affectation aux commandes)
           ├─ depenses
           ├─ notifications
           └─ journal_audit (ajout seul)
```

## 4. Circuit d'une commande (machine à états)

```
transmise ──réceptionner──▶ en_traitement[étiquetage → lavage → tri → repassage → rangement] ──valider rangement──▶ prête
    │                                                                                                         │
    └──annuler──▶ annulée                                                                     récupérer (partenaire)
                                                                                                              ▼
                                                                         clôturée ◀──remettre au client── remise_partenaire
```

| Action | Qui | Conditions |
|---|---|---|
| Réceptionner | blanchisseur | statut `transmise` ; **chaque pièce** a un verdict (conforme ou écart) |
| Valider l'étape | blanchisseur | statut `en_traitement` ; étape suivante dans l'ordre, jamais de saut |
| Reporter | blanchisseur | uniquement à l'étiquetage (document projet §4.2) |
| Récupérer | partenaire **propriétaire** | statut `prête` ; chaque pièce vérifiée |
| Remettre au client | partenaire propriétaire | statut `remise_partenaire` |
| Annuler | partenaire propriétaire ou admin | statut `transmise` uniquement (avant le dépôt) |

Chaque transition produit un événement horodaté et attribué. La logique vit dans `src/domain/commande/machine.ts`, sans dépendance à la base, et elle est testée.

## 5. Sécurité (cible ASVS niveau 2)

- Contrôle d'accès **côté serveur** à chaque action : rôle + `pressing_id` + propriété (un partenaire ne voit que ses commandes et ses clients). Tests IDOR prévus.
- `throttle` sur la connexion ; mots de passe hachés (argon2id) par la bibliothèque d'authentification.
- En-têtes : `Content-Security-Policy: frame-ancestors 'none'` et `X-Frame-Options: DENY` sur toutes les réponses.
- Base exposée sur `127.0.0.1` seulement ; secrets dans `.env`, jamais versionnés.
- Messages d'erreur en langage clair : jamais de code brut affiché.

## 6. Étapes

0. **Dépôt** : `C:\xampp\htdocs\PressiGo` relié à `github.com/ahetansaid/PressiGo` (privé). Documents, maquettes, cette note.
1. **Socle** : projet Next.js, jetons Fusion, Framer Motion, schéma Drizzle + migration, machine à états et calculs testés, PostgreSQL local (Docker).
   Un brouillon de socle existe dans `D:\Documents\Projet Ortzed1\Pressing-App\pressing-app` (non commité, à reprendre).
2. **Landing page** publique (Pexels + Motion) et écran de connexion ; authentification et rôles, données de démonstration.
3. Espace partenaire (commandes, nouvelle commande, récupération).
4. Espace atelier (réception, tableau, incidents, remise).
5. Espaces gestionnaire et admin.
6. Audit sécurité N2, tests d'accessibilité (axe, lecteur d'écran), mise en préproduction.
