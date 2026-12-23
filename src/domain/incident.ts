/**
 * Incidents (ADR-001 §3) : article endommagé, taché, perdu, ou écart de quantité.
 * Un incident se déclare pendant que la commande est sous la responsabilité du pressing ;
 * le statut et l'étape au moment du constat sont figés sur l'incident.
 */
import { z } from "zod";
import type { StatutCommande } from "./commande/machine";
import { champMontant } from "./finances";

export const TYPES_INCIDENT = ["endommage", "tache", "perdu", "ecart"] as const;
export type TypeIncident = (typeof TYPES_INCIDENT)[number];

export const LIBELLE_TYPE_INCIDENT: Record<TypeIncident, string> = {
  endommage: "Endommagé",
  tache: "Taché",
  perdu: "Perdu",
  ecart: "Écart de quantité",
};

export const STATUTS_INCIDENT = ["declare", "en_traitement", "resolu", "indemnise"] as const;
export type StatutIncident = (typeof STATUTS_INCIDENT)[number];

export const LIBELLE_STATUT_INCIDENT: Record<StatutIncident, string> = {
  declare: "Déclaré",
  en_traitement: "En traitement",
  resolu: "Résolu",
  indemnise: "Indemnisé",
};

/**
 * Suivi par le gestionnaire. Résolu et indemnisé sont définitifs : un incident clos ne se rouvre
 * pas (on en déclare un nouveau), pour que la trace remise au partenaire ne change plus.
 */
export const TRANSITIONS_INCIDENT: Record<StatutIncident, readonly StatutIncident[]> = {
  declare: ["en_traitement", "resolu", "indemnise"],
  en_traitement: ["resolu", "indemnise"],
  resolu: [],
  indemnise: [],
};
export const STATUTS_INCIDENT_OUVERTS: readonly StatutIncident[] = ["declare", "en_traitement"];
export const estIncidentOuvert = (s: StatutIncident) => STATUTS_INCIDENT_OUVERTS.includes(s);

/** Ce que le bouton propose, du point de vue de celui qui agit. */
export const LIBELLE_ACTION_INCIDENT: Record<Exclude<StatutIncident, "declare">, string> = {
  en_traitement: "Prendre en charge",
  resolu: "Marquer résolu",
  indemnise: "Indemniser",
};

export const MONTANT_MAX_INDEMNISATION = 5_000_000;

const note = (obligatoire: string | null) =>
  z
    .string()
    .trim()
    .max(500, { error: "Note trop longue (500 caractères au plus)." })
    .optional()
    .transform((s) => (s ? s : null))
    .refine((s) => obligatoire === null || (s !== null && s.length >= 3), { error: obligatoire ?? "" });

const montantIndemnisation = champMontant("Indiquez le montant de l'indemnisation, en francs.", MONTANT_MAX_INDEMNISATION);

export const traitementIncidentSchema = z.discriminatedUnion(
  "statut",
  [
    z.object({ statut: z.literal("en_traitement"), note: note(null) }),
    z.object({ statut: z.literal("resolu"), note: note("Expliquez au partenaire comment l'incident a été réglé.") }),
    z.object({
      statut: z.literal("indemnise"),
      note: note("Expliquez au partenaire ce qui est indemnisé et comment."),
      montant: montantIndemnisation,
    }),
  ],
  { error: "Choisissez la suite à donner à l'incident." },
);
export type TraitementIncident = z.infer<typeof traitementIncidentSchema>;

/** Avant la réception, les articles sont chez le partenaire ; après la récupération, aussi. */
export const STATUTS_DECLARABLES: readonly StatutCommande[] = ["en_traitement", "prete"];

export const saisieIncidentSchema = z.object({
  commandeId: z.uuid({ error: "Choisissez la commande concernée." }),
  /** vide = toute la commande */
  pieceId: z
    .union([z.uuid({ error: "Article inconnu." }), z.literal("")])
    .optional()
    .transform((v) => v || null),
  type: z.enum(TYPES_INCIDENT, { error: "Choisissez le type d'incident." }),
  description: z
    .string({ error: "Décrivez ce que vous constatez sur l'article." })
    .trim()
    .min(1, { error: "Décrivez ce que vous constatez sur l'article." })
    .max(1000, { error: "Description trop longue (1 000 caractères au plus)." }),
});
export type SaisieIncident = z.infer<typeof saisieIncidentSchema>;

/** INC-007 */
export function formaterNumeroIncident(seq: number): string {
  if (!Number.isInteger(seq) || seq < 1) throw new Error("numéro d'incident invalide");
  return `INC-${String(seq).padStart(3, "0")}`;
}

/* ---------- photo ---------- */

/** Taille maximale acceptée côté serveur, après réduction dans le navigateur. */
export const TAILLE_MAX_PHOTO = 3 * 1024 * 1024;

export type FormatPhoto = { ext: "jpg" | "png" | "webp"; type: "image/jpeg" | "image/png" | "image/webp" };

const commencePar = (o: Uint8Array, sig: number[], decalage = 0) => sig.every((b, i) => o[decalage + i] === b);

/**
 * Reconnaît le format par sa signature binaire, jamais par l'extension ni par le type
 * déclaré par le navigateur : un fichier HTML ou SVG renommé en .jpg est refusé.
 */
export function reconnaitrePhoto(octets: Uint8Array): FormatPhoto | null {
  if (octets.length < 12) return null;
  if (commencePar(octets, [0xff, 0xd8, 0xff])) return { ext: "jpg", type: "image/jpeg" };
  if (commencePar(octets, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return { ext: "png", type: "image/png" };
  // RIFF....WEBP
  if (commencePar(octets, [0x52, 0x49, 0x46, 0x46]) && commencePar(octets, [0x57, 0x45, 0x42, 0x50], 8)) return { ext: "webp", type: "image/webp" };
  return null;
}

export type VerdictPhoto = { ok: true; format: FormatPhoto } | { ok: false; message: string };

export function verifierPhoto(octets: Uint8Array): VerdictPhoto {
  if (octets.length === 0) return { ok: false, message: "La photo est vide. Reprenez-la." };
  if (octets.length > TAILLE_MAX_PHOTO) return { ok: false, message: "La photo est trop lourde (3 Mo au plus). Reprenez-la ou choisissez-en une autre." };
  const format = reconnaitrePhoto(octets);
  if (!format) return { ok: false, message: "Ce fichier n'est pas une photo reconnue. Utilisez une photo JPEG, PNG ou WebP." };
  return { ok: true, format };
}
