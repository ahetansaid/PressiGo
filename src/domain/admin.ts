/**
 * Administration du pressing : comptes, catalogue, réglages, journal (document projet §9 :
 * « comptes par profil avec habilitations ; journalisation de toutes les validations »).
 */
import { z } from "zod";
import type { Role } from "./commande/machine";
import { champMontant } from "./finances";
import { normaliserTelephone } from "./telephone";

/* ---------- comptes ---------- */

export const ROLES_COMPTE = ["partenaire", "blanchisseur", "gestionnaire", "admin"] as const satisfies readonly Role[];

/** Ce que chaque profil peut faire, en clair, pour choisir le bon rôle à la création. */
export const DESCRIPTION_ROLE: Record<Role, string> = {
  partenaire: "Prend les commandes chez ses clients, les dépose et les récupère, déclare ses paiements.",
  blanchisseur: "Réceptionne les articles, valide les cinq étapes, signale les incidents, remet les commandes.",
  gestionnaire: "Confirme les paiements, suit les soldes, les incidents, les dépenses et les finances.",
  admin: "Gère les comptes, le catalogue, les réglages du pressing ; consulte le journal d'activité.",
};

const nomPersonne = z
  .string({ error: "Indiquez le nom et le prénom." })
  .trim()
  .min(2, { error: "Indiquez le nom et le prénom." })
  .max(80, { error: "Nom trop long (80 caractères au plus)." });

const telephone = z
  .string({ error: "Indiquez le numéro de téléphone." })
  .transform((s, ctx) => {
    const t = normaliserTelephone(s);
    if (!t.ok) {
      ctx.addIssue({ code: "custom", message: t.message });
      return z.NEVER;
    }
    return t.e164;
  });

const zone = z
  .string()
  .trim()
  .max(60, { error: "Zone trop longue (60 caractères au plus)." })
  .optional()
  .transform((s) => (s ? s : null));

export const nouveauCompteSchema = z.object({
  nom: nomPersonne,
  telephone,
  role: z.enum(ROLES_COMPTE, { error: "Choisissez le profil de la personne." }),
  zone,
});
export type NouveauCompteSaisi = z.infer<typeof nouveauCompteSchema>;

/** Le rôle ne change pas après coup : il porte l'historique (commandes, validations, paiements). */
export const modificationCompteSchema = z.object({ nom: nomPersonne, telephone, zone });

/**
 * Mot de passe provisoire : 12 caractères tirés au hasard (générateur cryptographique), sans
 * caractères ambigus (0/O, 1/l/I), groupés par 4 pour être dictés au téléphone. ≈ 68 bits.
 */
const ALPHABET = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export function genererMotDePasseProvisoire(): string {
  const limite = 256 - (256 % ALPHABET.length); // rejet : pas de biais vers les premiers caractères
  const car: string[] = [];
  while (car.length < 12) {
    const octets = crypto.getRandomValues(new Uint8Array(16));
    for (const o of octets) if (o < limite && car.length < 12) car.push(ALPHABET[o % ALPHABET.length]);
  }
  return `${car.slice(0, 4).join("")}-${car.slice(4, 8).join("")}-${car.slice(8).join("")}`;
}

/** Choix du mot de passe par la personne elle-même. */
export const LONGUEUR_MIN_MOT_DE_PASSE = 10;
export const changementMotDePasseSchema = z
  .object({
    actuel: z.string({ error: "Indiquez votre mot de passe actuel." }).min(1, { error: "Indiquez votre mot de passe actuel." }),
    nouveau: z
      .string({ error: "Choisissez un nouveau mot de passe." })
      .min(LONGUEUR_MIN_MOT_DE_PASSE, { error: `Le nouveau mot de passe doit contenir au moins ${LONGUEUR_MIN_MOT_DE_PASSE} caractères.` })
      .max(128, { error: "Mot de passe trop long (128 caractères au plus)." }),
    confirmation: z.string().optional(),
  })
  .refine((d) => d.nouveau !== d.actuel, { error: "Choisissez un mot de passe différent de l'actuel.", path: ["nouveau"] })
  .refine((d) => d.nouveau === d.confirmation, { error: "Les deux saisies ne correspondent pas. Retapez le nouveau mot de passe.", path: ["confirmation"] });

/* ---------- catalogue ---------- */

export const PRIX_MAX_ARTICLE = 1_000_000;

export const articleSchema = z
  .object({
    code: z
      .string({ error: "Indiquez un code court. Exemple : CHEMISE." })
      .trim()
      .transform((s) => s.toUpperCase().replace(/\s+/g, "_"))
      .pipe(
        z
          .string()
          .min(2, { error: "Indiquez un code court. Exemple : CHEMISE." })
          .max(20, { error: "Code trop long (20 caractères au plus)." })
          .regex(/^[A-Z0-9_-]+$/, { error: "Le code ne contient que des lettres sans accent, des chiffres, - ou _. Exemple : COSTUME_2P." }),
      ),
    nom: z
      .string({ error: "Indiquez le nom de l'article tel que les partenaires le verront." })
      .trim()
      .min(2, { error: "Indiquez le nom de l'article tel que les partenaires le verront." })
      .max(60, { error: "Nom trop long (60 caractères au plus)." }),
    prixClient: champMontant("Indiquez le prix payé par le client, en francs.", PRIX_MAX_ARTICLE),
    prixPressing: champMontant("Indiquez le prix dû au pressing par le partenaire, en francs.", PRIX_MAX_ARTICLE),
  })
  .refine((a) => a.prixPressing <= a.prixClient, {
    error: "Le prix pressing dépasse le prix client : le partenaire perdrait de l'argent sur chaque article.",
    path: ["prixPressing"],
  });
export type ArticleSaisi = z.infer<typeof articleSchema>;

/* ---------- réglages du pressing ---------- */

const heures = (libelle: string) =>
  z
    .string({ error: `Indiquez ${libelle}, en heures.` })
    .trim()
    .regex(/^\d{1,4}$/, { error: `Indiquez ${libelle} en heures, en chiffres. Exemple : 24.` })
    .transform(Number)
    .pipe(
      z
        .number()
        .int()
        .min(1, { error: `${libelle[0].toUpperCase()}${libelle.slice(1)} doit être d'au moins 1 heure.` })
        .max(720, { error: `${libelle[0].toUpperCase()}${libelle.slice(1)} ne peut pas dépasser 720 heures (30 jours).` }),
    );

export const reglagesSchema = z.object({
  nom: z
    .string({ error: "Indiquez le nom du pressing." })
    .trim()
    .min(2, { error: "Indiquez le nom du pressing." })
    .max(80, { error: "Nom trop long (80 caractères au plus)." }),
  telephone: z
    .string()
    .optional()
    .transform((s, ctx) => {
      if (!s || !s.trim()) return null;
      const t = normaliserTelephone(s);
      if (!t.ok) {
        ctx.addIssue({ code: "custom", message: t.message });
        return z.NEVER;
      }
      return t.e164;
    }),
  adresse: z
    .string()
    .trim()
    .max(160, { error: "Adresse trop longue (160 caractères au plus)." })
    .optional()
    .transform((s) => (s ? s : null)),
  seuilSoldePartenaire: champMontant("Indiquez le seuil d'alerte des soldes, en francs.", 100_000_000),
  delaiEtapeBloqueeHeures: heures("le délai avant alerte « étape bloquée »"),
  delaiStandardHeures: heures("le délai de traitement standard"),
});
export type ReglagesSaisis = z.infer<typeof reglagesSchema>;

/* ---------- journal ---------- */

/** Familles d'actions du journal, pour filtrer : préfixe de l'action → libellé. */
export const FAMILLES_JOURNAL = {
  commande: "Commandes",
  client: "Clients des partenaires",
  incident: "Incidents",
  paiement: "Paiements",
  depense: "Dépenses",
  solde: "Rappels de solde",
  compte: "Comptes",
  catalogue: "Catalogue",
  reglages: "Réglages",
} as const;
export type FamilleJournal = keyof typeof FAMILLES_JOURNAL;
export const estFamilleJournal = (v: unknown): v is FamilleJournal => typeof v === "string" && Object.hasOwn(FAMILLES_JOURNAL, v);

/** Libellé lisible d'une action technique (« paiement.confirmer » → « Paiement confirmé »). */
export const LIBELLE_ACTION: Record<string, string> = {
  "client.creer": "Client ajouté au carnet",
  "commande.creer": "Commande créée",
  "commande.receptionner": "Articles réceptionnés à l'atelier",
  "commande.valider_etape": "Étape validée",
  "commande.reporter": "Date promise reportée",
  "commande.recuperer": "Commande récupérée par le partenaire",
  "commande.remettre_client": "Commande remise au client",
  "commande.annuler": "Commande annulée",
  "incident.declarer": "Incident déclaré",
  "incident.traiter": "Incident traité",
  "paiement.declarer": "Paiement déclaré",
  "paiement.confirmer": "Paiement confirmé",
  "paiement.rejeter": "Paiement refusé",
  "depense.enregistrer": "Dépense enregistrée",
  "solde.rappeler": "Rappel de solde envoyé",
  "compte.creer": "Compte créé",
  "compte.modifier": "Compte modifié",
  "compte.suspendre": "Compte suspendu",
  "compte.reactiver": "Compte réactivé",
  "compte.reinitialiser": "Mot de passe réinitialisé",
  "compte.changer_mot_de_passe": "Mot de passe changé par la personne",
  "catalogue.creer": "Article ajouté au catalogue",
  "catalogue.modifier": "Article modifié",
  "catalogue.retirer": "Article retiré du catalogue",
  "catalogue.remettre": "Article remis au catalogue",
  "reglages.modifier": "Réglages du pressing modifiés",
};
export const libelleAction = (a: string) => LIBELLE_ACTION[a] ?? a;
