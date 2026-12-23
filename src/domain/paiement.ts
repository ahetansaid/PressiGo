/**
 * Paiements des partenaires au pressing (document projet §5.1).
 * Les règlements se font HORS plateforme : le partenaire déclare, le gestionnaire constate
 * et confirme (ou refuse, avec un motif). Seuls les paiements confirmés réduisent le solde.
 */
import { z } from "zod";
import type { StatutCommande } from "./commande/machine";

export const MODES_PAIEMENT = ["especes", "mobile_money", "autre"] as const;
export type ModePaiement = (typeof MODES_PAIEMENT)[number];
export const LIBELLE_MODE_PAIEMENT: Record<ModePaiement, string> = {
  especes: "Espèces",
  mobile_money: "Mobile money",
  autre: "Autre",
};

export const STATUTS_PAIEMENT = ["declare", "confirme", "rejete"] as const;
export type StatutPaiement = (typeof STATUTS_PAIEMENT)[number];
export const LIBELLE_STATUT_PAIEMENT: Record<StatutPaiement, string> = {
  declare: "À confirmer",
  confirme: "Confirmé",
  rejete: "Refusé",
};

/** Une commande devient due au pressing quand le partenaire l'a récupérée. */
export const STATUTS_DUS: readonly StatutCommande[] = ["remise_partenaire", "cloturee"];

/** Plafond d'un paiement : au-delà, c'est presque toujours une faute de frappe. */
export const MONTANT_MAX_PAIEMENT = 10_000_000;
/** Au-delà, le partenaire attend que le pressing traite ses déclarations précédentes. */
export const MAX_PAIEMENTS_EN_ATTENTE = 10;

/** « 15 000 », « 15000 F », « 15.000 » → 15000 ; tout le reste est refusé. */
const montantSaisi = z
  .string()
  .trim()
  .min(1, { error: "Indiquez le montant versé, en francs." })
  .transform((s) => s.replace(/[\s  .]/g, "").replace(/f(cfa)?$/i, ""))
  .pipe(
    z
      .string()
      .regex(/^\d+$/, { error: "Indiquez le montant en chiffres, sans centimes. Exemple : 15000." })
      .transform(Number)
      .pipe(
        z
          .number()
          .int()
          .min(1, { error: "Le montant doit être supérieur à zéro." })
          .max(MONTANT_MAX_PAIEMENT, { error: "Montant trop élevé : vérifiez le nombre de zéros." }),
      ),
  );

export const saisiePaiementSchema = z.object({
  montant: montantSaisi,
  mode: z.enum(MODES_PAIEMENT, { error: "Choisissez le moyen de paiement." }),
  reference: z
    .string()
    .trim()
    .max(60, { error: "Référence trop longue (60 caractères au plus)." })
    .optional()
    // Zod 4 : une valeur par défaut ne passe pas par les transformations, d'où optional() + transform
    .transform((s) => (s ? s : null)),
});
export type SaisiePaiement = z.infer<typeof saisiePaiementSchema>;

export const motifRejetSchema = z
  .string()
  .trim()
  .min(3, { error: "Expliquez au partenaire pourquoi le paiement est refusé." })
  .max(300, { error: "Motif trop long (300 caractères au plus)." });

export type CommandeDue = { id: string; du: number; dejaAffecte: number };
export type Affectation = { commandeId: string; montant: number };

/**
 * Répartit un paiement confirmé sur les commandes dues, de la plus ancienne à la plus récente
 * (l'ordre du tableau). Ce qui dépasse le dû reste une avance : elle compte dans le solde
 * mais n'est affectée à aucune commande.
 */
export function affecterPaiement(montant: number, commandes: CommandeDue[]): { affectations: Affectation[]; avance: number } {
  if (!Number.isInteger(montant) || montant <= 0) throw new RangeError(`montant invalide : ${montant}`);
  let reste = montant;
  const affectations: Affectation[] = [];
  for (const c of commandes) {
    if (reste === 0) break;
    const ouvert = c.du - c.dejaAffecte;
    if (ouvert <= 0) continue;
    const part = Math.min(ouvert, reste);
    affectations.push({ commandeId: c.id, montant: part });
    reste -= part;
  }
  return { affectations, avance: reste };
}

export type SituationSolde = "a_jour" | "sous_seuil" | "au_dessus";

/** Situation affichée au gestionnaire : un solde nul ou une avance, c'est « à jour ». */
export function situationSolde(solde: number, seuil: number): SituationSolde {
  if (solde <= 0) return "a_jour";
  return solde > seuil ? "au_dessus" : "sous_seuil";
}
