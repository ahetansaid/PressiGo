# PressiGo

**Votre pressing, mieux organisé.**

PressiGo (Pressing + Go) gère un pressing de bout en bout : de la prise de commande chez le client par un partenaire jusqu'à la restitution des articles traités, avec une trace et une validation à chaque passage de main.

| Profil | Appareil | Rôle |
|---|---|---|
| Partenaire | téléphone | prend les commandes chez les clients, dépose et récupère au pressing, remet au client |
| Blanchisseur | tablette d'atelier | réceptionne et vérifie les articles, traite les 5 étapes, signale les incidents |
| Gestionnaire | ordinateur | confirme les paiements, suit les soldes, les dépenses et la situation financière |
| Administrateur | ordinateur | utilisateurs et droits, catalogue et double tarification, journal d'activité |

La plateforme **n'encaisse aucun paiement** : elle constate et suit les règlements faits hors ligne (espèces, mobile money).

## État du projet

**Étape 0 : cadrage terminé, code pas encore commencé.**

- [x] Document projet v1.0 : [`docs/cahier-des-charges/`](docs/cahier-des-charges/)
- [x] Direction visuelle **Fusion** et prototype cliquable des 22 écrans : [`docs/maquettes/02-prototype-fusion.html`](docs/maquettes/02-prototype-fusion.html) (à ouvrir dans un navigateur)
- [x] Architecture et modèle de données : [`docs/ADR-001-architecture.md`](docs/ADR-001-architecture.md)
- [ ] Socle technique (Next.js, PostgreSQL, Drizzle, Framer Motion)
- [ ] Landing page publique et connexion
- [ ] Espaces partenaire, atelier, gestionnaire, administrateur
- [ ] Audit de sécurité (OWASP ASVS niveau 2) et d'accessibilité (WCAG 2.2 AA)

## Stack prévue

Next.js 16 (App Router) · TypeScript · PostgreSQL 18 · Drizzle ORM · Tailwind CSS v4 · Framer Motion (`motion`) · Zod · Vitest.
Détails et raisons : [`docs/ADR-001-architecture.md`](docs/ADR-001-architecture.md).

## Organisation du dépôt

```
docs/
  ADR-001-architecture.md     décisions techniques, modèle de données, circuit des commandes
  cahier-des-charges/         document projet (docx + pdf)
  maquettes/                  pistes d'identité et prototype Fusion (HTML autonomes)
```

Le code de l'application sera ajouté à la racine lors de l'étape 1.

---
Drwintech SaaS Solutions · Porto-Novo · dépôt privé
