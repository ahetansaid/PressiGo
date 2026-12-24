/**
 * Schéma PostgreSQL de PressiGo (ADR-001 §3).
 * Colonnes en camelCase côté TypeScript, snake_case en base (option `casing` de Drizzle).
 * Montants : entiers en francs CFA.
 */
import { sql } from "drizzle-orm";
import {
  bigint,
  bigserial,
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { ETAPES, STATUTS } from "@/domain/commande/machine";

/* ---------- énumérations ---------- */
export const roleEnum = pgEnum("role", ["admin", "partenaire", "blanchisseur", "gestionnaire"]);
export const statutCommandeEnum = pgEnum("statut_commande", STATUTS);
export const etapeEnum = pgEnum("etape", ETAPES);
export const typeControleEnum = pgEnum("type_controle", ["reception", "remise"]);
export const verdictEnum = pgEnum("verdict", ["conforme", "ecart"]);
export const typeIncidentEnum = pgEnum("type_incident", ["endommage", "tache", "perdu", "ecart"]);
export const statutIncidentEnum = pgEnum("statut_incident", ["declare", "en_traitement", "resolu", "indemnise"]);
export const modePaiementEnum = pgEnum("mode_paiement", ["especes", "mobile_money", "autre"]);
export const statutPaiementEnum = pgEnum("statut_paiement", ["declare", "confirme", "rejete"]);
export const categorieDepenseEnum = pgEnum("categorie_depense", ["consommables", "energie", "maintenance", "autre"]);

const cree = () => timestamp({ withTimezone: true }).defaultNow().notNull();
const montant = () => integer().notNull();

/* ---------- pressing et personnes ---------- */
export const pressings = pgTable("pressings", {
  id: uuid().defaultRandom().primaryKey(),
  nom: text().notNull(),
  telephone: text(),
  adresse: text(),
  seuilSoldePartenaire: integer().notNull().default(100000),
  delaiEtapeBloqueeHeures: integer().notNull().default(24),
  delaiStandardHeures: integer().notNull().default(48),
  creeLe: cree(),
});

const modifie = () =>
  timestamp({ withTimezone: true })
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull();

/**
 * Personnes. Sert aussi de table « user » à Better Auth (cf. src/lib/auth.ts, mapping des champs) :
 * une personne n'existe qu'une fois, avec son pressing et son rôle.
 * Le téléphone est l'identifiant de connexion : unique sur toute la plateforme en V1.
 * L'e-mail est exigé par Better Auth ; sans e-mail réel, on stocke une adresse technique non routable.
 */
export const utilisateurs = pgTable(
  "utilisateurs",
  {
    id: uuid().defaultRandom().primaryKey(),
    pressingId: uuid().notNull().references(() => pressings.id, { onDelete: "restrict" }),
    nom: text().notNull(),
    telephone: text().notNull(),
    telephoneVerifie: boolean().notNull().default(false),
    email: text().notNull(),
    emailVerifie: boolean().notNull().default(false),
    image: text(),
    role: roleEnum().notNull(),
    /** zone de prospection, pour les partenaires */
    zone: text(),
    actif: boolean().notNull().default(true),
    /** mot de passe provisoire donné par l'administrateur : à changer avant tout accès */
    motDePasseAChanger: boolean().notNull().default(false),
    creeLe: cree(),
    modifieLe: modifie(),
  },
  (t) => [
    uniqueIndex("utilisateurs_telephone").on(t.telephone),
    uniqueIndex("utilisateurs_email").on(t.email),
    index("utilisateurs_role").on(t.pressingId, t.role),
  ],
);

/*
 * ---------- tables techniques de Better Auth (noms français, colonnes attendues par la bibliothèque) ----------
 * Avec `generateId: "uuid"`, Better Auth n'envoie PAS d'identifiant : il compte sur la base
 * (`values (default, …)`). Chaque `id` doit donc avoir `defaultRandom()`, sinon connexion en erreur 500.
 */
export const sessions = pgTable(
  "sessions",
  {
    id: uuid().defaultRandom().primaryKey(),
    expiresAt: timestamp({ withTimezone: true }).notNull(),
    token: text().notNull().unique(),
    createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
    updatedAt: modifie(),
    ipAddress: text(),
    userAgent: text(),
    userId: uuid()
      .notNull()
      .references(() => utilisateurs.id, { onDelete: "cascade" }),
  },
  (t) => [index("sessions_utilisateur").on(t.userId)],
);

/** Identifiants de connexion : le mot de passe haché vit ici (providerId = "credential"). */
export const comptesAuth = pgTable(
  "comptes_auth",
  {
    id: uuid().defaultRandom().primaryKey(),
    accountId: text().notNull(),
    providerId: text().notNull(),
    userId: uuid()
      .notNull()
      .references(() => utilisateurs.id, { onDelete: "cascade" }),
    accessToken: text(),
    refreshToken: text(),
    idToken: text(),
    accessTokenExpiresAt: timestamp({ withTimezone: true }),
    refreshTokenExpiresAt: timestamp({ withTimezone: true }),
    scope: text(),
    password: text(),
    createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
    updatedAt: modifie(),
  },
  (t) => [index("comptes_auth_utilisateur").on(t.userId)],
);

export const verifications = pgTable(
  "verifications",
  {
    id: uuid().defaultRandom().primaryKey(),
    identifier: text().notNull(),
    value: text().notNull(),
    expiresAt: timestamp({ withTimezone: true }).notNull(),
    createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
    updatedAt: modifie(),
  },
  (t) => [index("verifications_identifiant").on(t.identifier)],
);

/** Limitation des tentatives (connexion notamment), stockée en base pour survivre aux redémarrages. */
export const limitesDebit = pgTable("limites_debit", {
  id: uuid().defaultRandom().primaryKey(),
  key: text().notNull().unique(),
  count: integer().notNull(),
  lastRequest: bigint({ mode: "number" }).notNull(),
});

export const clients = pgTable(
  "clients",
  {
    id: uuid().defaultRandom().primaryKey(),
    pressingId: uuid().notNull().references(() => pressings.id),
    partenaireId: uuid().notNull().references(() => utilisateurs.id),
    nom: text().notNull(),
    telephone: text().notNull(),
    quartier: text(),
    creeLe: cree(),
  },
  (t) => [index("clients_partenaire").on(t.partenaireId)],
);

/* ---------- catalogue (double tarification) ---------- */
export const articlesCatalogue = pgTable(
  "articles_catalogue",
  {
    id: uuid().defaultRandom().primaryKey(),
    pressingId: uuid().notNull().references(() => pressings.id),
    code: text().notNull(),
    nom: text().notNull(),
    prixClient: montant(),
    prixPressing: montant(),
    actif: boolean().notNull().default(true),
    modifieLe: cree(),
  },
  (t) => [
    uniqueIndex("catalogue_code_par_pressing").on(t.pressingId, t.code),
    check("catalogue_prix_positifs", sql`${t.prixClient} >= 0 AND ${t.prixPressing} >= 0`),
  ],
);

/* ---------- commandes ---------- */
export const commandes = pgTable(
  "commandes",
  {
    id: uuid().defaultRandom().primaryKey(),
    pressingId: uuid().notNull().references(() => pressings.id),
    /** CMD-0142 : unique par pressing */
    numero: text().notNull(),
    partenaireId: uuid().notNull().references(() => utilisateurs.id),
    clientId: uuid().notNull().references(() => clients.id),
    statut: statutCommandeEnum().notNull().default("transmise"),
    etape: etapeEnum(),
    datePromise: date().notNull(),
    observations: text(),
    montantClient: montant(),
    montantPressing: montant(),
    ajustementClient: integer().notNull().default(0),
    motifAjustement: text(),
    creeLe: cree(),
    recueLe: timestamp({ withTimezone: true }),
    preteLe: timestamp({ withTimezone: true }),
    remisePartenaireLe: timestamp({ withTimezone: true }),
    clotureeLe: timestamp({ withTimezone: true }),
  },
  (t) => [
    uniqueIndex("commandes_numero_par_pressing").on(t.pressingId, t.numero),
    index("commandes_partenaire_statut").on(t.partenaireId, t.statut),
    index("commandes_atelier").on(t.pressingId, t.statut, t.etape),
    check("commandes_montants_positifs", sql`${t.montantClient} >= 0 AND ${t.montantPressing} >= 0`),
    // l'étape n'existe que pendant le traitement
    check("commandes_etape_coherente", sql`(${t.statut} = 'en_traitement') = (${t.etape} IS NOT NULL)`),
    check("commandes_motif_si_ajustement", sql`${t.ajustementClient} = 0 OR ${t.motifAjustement} IS NOT NULL`),
  ],
);

export const lignesCommande = pgTable(
  "lignes_commande",
  {
    id: uuid().defaultRandom().primaryKey(),
    commandeId: uuid().notNull().references(() => commandes.id, { onDelete: "cascade" }),
    articleId: uuid().notNull().references(() => articlesCatalogue.id),
    /** instantané : le catalogue peut changer, la commande non */
    libelle: text().notNull(),
    quantite: integer().notNull(),
    prixClientUnitaire: montant(),
    prixPressingUnitaire: montant(),
    etatConstate: text(),
  },
  (t) => [check("lignes_quantite_positive", sql`${t.quantite} > 0`)],
);

/** Une ligne par article physique : unité des contrôles et des incidents. */
export const pieces = pgTable(
  "pieces",
  {
    id: uuid().defaultRandom().primaryKey(),
    pressingId: uuid().notNull().references(() => pressings.id),
    commandeId: uuid().notNull().references(() => commandes.id, { onDelete: "cascade" }),
    ligneId: uuid().notNull().references(() => lignesCommande.id, { onDelete: "cascade" }),
    /** ET-0142-03 */
    etiquette: text().notNull(),
  },
  (t) => [uniqueIndex("pieces_etiquette_par_pressing").on(t.pressingId, t.etiquette), index("pieces_commande").on(t.commandeId)],
);

/** Contrôle contradictoire : réception (partenaire → pressing) ou remise (pressing → partenaire). */
export const controles = pgTable(
  "controles",
  {
    id: uuid().defaultRandom().primaryKey(),
    pressingId: uuid().notNull().references(() => pressings.id),
    commandeId: uuid().notNull().references(() => commandes.id),
    type: typeControleEnum().notNull(),
    effectuePar: uuid().notNull().references(() => utilisateurs.id),
    /** la contrepartie confirme (le partenaire à la réception, le partenaire à la remise) */
    confirmePar: uuid().references(() => utilisateurs.id),
    creeLe: cree(),
    confirmeLe: timestamp({ withTimezone: true }),
  },
  (t) => [uniqueIndex("controles_un_par_type").on(t.commandeId, t.type)],
);

export const controlePieces = pgTable(
  "controle_pieces",
  {
    controleId: uuid().notNull().references(() => controles.id, { onDelete: "cascade" }),
    pieceId: uuid().notNull().references(() => pieces.id),
    verdict: verdictEnum().notNull(),
    commentaire: text(),
  },
  (t) => [primaryKey({ columns: [t.controleId, t.pieceId] }), check("ecart_commente", sql`${t.verdict} = 'conforme' OR ${t.commentaire} IS NOT NULL`)],
);

/** Historique des transitions : ajout seul (trigger dans la migration). */
export const evenementsCommande = pgTable(
  "evenements_commande",
  {
    id: bigserial({ mode: "number" }).primaryKey(),
    pressingId: uuid().notNull().references(() => pressings.id),
    commandeId: uuid().notNull().references(() => commandes.id),
    auteurId: uuid().notNull().references(() => utilisateurs.id),
    action: text().notNull(),
    deStatut: statutCommandeEnum(),
    versStatut: statutCommandeEnum().notNull(),
    deEtape: etapeEnum(),
    versEtape: etapeEnum(),
    ecarts: integer().notNull().default(0),
    observation: text(),
    creeLe: cree(),
  },
  (t) => [index("evenements_commande_chrono").on(t.commandeId, t.creeLe)],
);

/* ---------- incidents ---------- */
export const incidents = pgTable(
  "incidents",
  {
    id: uuid().defaultRandom().primaryKey(),
    pressingId: uuid().notNull().references(() => pressings.id),
    numero: text().notNull(),
    commandeId: uuid().notNull().references(() => commandes.id),
    pieceId: uuid().references(() => pieces.id),
    type: typeIncidentEnum().notNull(),
    /** statut et étape au moment du constat : situent la responsabilité */
    statutConstat: statutCommandeEnum().notNull(),
    etapeConstat: etapeEnum(),
    description: text().notNull(),
    /** clé de stockage privé (hors racine web) */
    photoCle: text(),
    statut: statutIncidentEnum().notNull().default("declare"),
    montantIndemnisation: integer(),
    declarePar: uuid().notNull().references(() => utilisateurs.id),
    creeLe: cree(),
    resoluLe: timestamp({ withTimezone: true }),
    /** dernière décision du gestionnaire, transmise au partenaire */
    noteTraitement: text(),
    traitePar: uuid().references(() => utilisateurs.id),
  },
  (t) => [
    uniqueIndex("incidents_numero_par_pressing").on(t.pressingId, t.numero),
    index("incidents_ouverts").on(t.pressingId, t.statut),
    // une indemnisation porte toujours un montant, et seulement elle
    check(
      "incidents_indemnisation_coherente",
      sql`(${t.statut} = 'indemnise') = (${t.montantIndemnisation} IS NOT NULL) AND coalesce(${t.montantIndemnisation}, 1) > 0`,
    ),
    // un incident clos (résolu ou indemnisé) a une date de clôture, et seulement lui
    check("incidents_cloture_coherente", sql`(${t.statut} IN ('resolu', 'indemnise')) = (${t.resoluLe} IS NOT NULL)`),
  ],
);

/* ---------- finances (déclaratif, aucun encaissement) ---------- */
export const paiements = pgTable(
  "paiements",
  {
    id: uuid().defaultRandom().primaryKey(),
    pressingId: uuid().notNull().references(() => pressings.id),
    partenaireId: uuid().notNull().references(() => utilisateurs.id),
    montant: montant(),
    mode: modePaiementEnum().notNull(),
    /** référence de transaction mobile money, le cas échéant */
    reference: text(),
    statut: statutPaiementEnum().notNull().default("declare"),
    declarePar: uuid().notNull().references(() => utilisateurs.id),
    declareLe: cree(),
    traitePar: uuid().references(() => utilisateurs.id),
    traiteLe: timestamp({ withTimezone: true }),
    motifRejet: text(),
  },
  (t) => [
    index("paiements_partenaire").on(t.partenaireId, t.statut),
    check("paiements_montant_positif", sql`${t.montant} > 0`),
    check("paiements_traitement_coherent", sql`(${t.statut} = 'declare') = (${t.traitePar} IS NULL)`),
    check("paiements_motif_si_rejet", sql`${t.statut} <> 'rejete' OR ${t.motifRejet} IS NOT NULL`),
  ],
);

export const paiementCommandes = pgTable(
  "paiement_commandes",
  {
    paiementId: uuid().notNull().references(() => paiements.id, { onDelete: "cascade" }),
    commandeId: uuid().notNull().references(() => commandes.id),
    montantAffecte: montant(),
  },
  (t) => [primaryKey({ columns: [t.paiementId, t.commandeId] }), check("affectation_positive", sql`${t.montantAffecte} > 0`)],
);

export const depenses = pgTable(
  "depenses",
  {
    id: uuid().defaultRandom().primaryKey(),
    pressingId: uuid().notNull().references(() => pressings.id),
    categorie: categorieDepenseEnum().notNull(),
    libelle: text().notNull(),
    montant: montant(),
    dateDepense: date().notNull(),
    saisiPar: uuid().notNull().references(() => utilisateurs.id),
    creeLe: cree(),
  },
  (t) => [index("depenses_periode").on(t.pressingId, t.dateDepense), check("depenses_montant_positif", sql`${t.montant} > 0`)],
);

/* ---------- notifications et journal ---------- */
export const notifications = pgTable(
  "notifications",
  {
    id: uuid().defaultRandom().primaryKey(),
    pressingId: uuid().notNull().references(() => pressings.id),
    destinataireId: uuid().notNull().references(() => utilisateurs.id),
    type: text().notNull(),
    titre: text().notNull(),
    corps: text().notNull(),
    lien: text(),
    lueLe: timestamp({ withTimezone: true }),
    creeLe: cree(),
  },
  (t) => [index("notifications_non_lues").on(t.destinataireId, t.lueLe)],
);

/** Registre de toutes les actions : ajout seul (trigger dans la migration). */
export const journalAudit = pgTable(
  "journal_audit",
  {
    id: bigserial({ mode: "number" }).primaryKey(),
    pressingId: uuid().notNull().references(() => pressings.id),
    auteurId: uuid().references(() => utilisateurs.id),
    action: text().notNull(),
    objetType: text().notNull(),
    objetId: text(),
    details: jsonb(),
    creeLe: cree(),
  },
  (t) => [index("journal_chrono").on(t.pressingId, t.creeLe)],
);
