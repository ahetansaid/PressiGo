/**
 * Suivi financier du pressing (document projet §5.2) : dépenses saisies par le gestionnaire,
 * mouvements et situation sur une période. Déclaratif : la plateforme constate, n'encaisse rien.
 */
import { z } from "zod";
import { ajouterJours, estJourValide, joursEntre } from "./dates";

export const CATEGORIES_DEPENSE = ["consommables", "energie", "maintenance", "autre"] as const;
export type CategorieDepense = (typeof CATEGORIES_DEPENSE)[number];
export const LIBELLE_CATEGORIE_DEPENSE: Record<CategorieDepense, string> = {
  consommables: "Consommables (lessive, cintres, housses…)",
  energie: "Énergie et eau",
  maintenance: "Entretien et réparations",
  autre: "Autre achat",
};
/** Libellé court, pour les tableaux. */
export const LIBELLE_COURT_CATEGORIE: Record<CategorieDepense, string> = {
  consommables: "Consommables",
  energie: "Énergie et eau",
  maintenance: "Entretien",
  autre: "Autre",
};

export const MONTANT_MAX_DEPENSE = 10_000_000;
/** Une dépense se saisit au plus un an après coup : au-delà, c'est presque toujours une erreur de date. */
export const ANCIENNETE_MAX_DEPENSE_JOURS = 366;
/** Une période affichée couvre au plus un an : au-delà, la liste devient illisible. */
export const DUREE_MAX_PERIODE_JOURS = 366;

/** « 15 000 », « 15000 F », « 15.000 » → 15000 ; tout le reste est refusé. */
export function champMontant(vide: string, max: number) {
  return z
    .string({ error: vide })
    .trim()
    .min(1, { error: vide })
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
            .max(max, { error: "Montant trop élevé : vérifiez le nombre de zéros." }),
        ),
    );
}

/** La date d'une dépense : ni dans le futur, ni plus d'un an en arrière. */
export function saisieDepenseSchema(aujourdHui: string) {
  return z.object({
    categorie: z.enum(CATEGORIES_DEPENSE, { error: "Choisissez le type de dépense." }),
    libelle: z
      .string({ error: "Décrivez la dépense. Exemple : 10 kg de lessive." })
      .trim()
      .min(2, { error: "Décrivez la dépense. Exemple : 10 kg de lessive." })
      .max(120, { error: "Description trop longue (120 caractères au plus)." }),
    montant: champMontant("Indiquez le montant payé, en francs.", MONTANT_MAX_DEPENSE),
    dateDepense: z
      .string({ error: "Indiquez la date de la dépense." })
      .trim()
      .refine(estJourValide, { error: "Indiquez une date valide. Exemple : 15/12/2026." })
      .refine((j) => j <= aujourdHui, { error: "La date ne peut pas être dans le futur." })
      .refine((j) => joursEntre(j, aujourdHui) <= ANCIENNETE_MAX_DEPENSE_JOURS, {
        error: "Cette date a plus d'un an : vérifiez l'année.",
      }),
  });
}
export type SaisieDepense = z.infer<ReturnType<typeof saisieDepenseSchema>>;

/* ---------- périodes ---------- */

export type Periode = { du: string; au: string };

export const premierDuMois = (jour: string) => `${jour.slice(0, 7)}-01`;

/** Raccourcis proposés à l'écran. */
export function periodesRapides(aujourdHui: string): { cle: string; libelle: string; periode: Periode }[] {
  const debutMois = premierDuMois(aujourdHui);
  const finMoisDernier = ajouterJours(debutMois, -1);
  return [
    { cle: "mois", libelle: "Ce mois-ci", periode: { du: debutMois, au: aujourdHui } },
    { cle: "mois-dernier", libelle: "Le mois dernier", periode: { du: premierDuMois(finMoisDernier), au: finMoisDernier } },
    { cle: "30j", libelle: "30 derniers jours", periode: { du: ajouterJours(aujourdHui, -29), au: aujourdHui } },
  ];
}

/**
 * Période lue dans l'adresse (?du=…&au=…). Absente : le mois en cours. Invalide : le mois en
 * cours aussi, avec un message expliquant pourquoi la demande n'a pas été suivie.
 */
export function lirePeriode(du: unknown, au: unknown, aujourdHui: string): { periode: Periode; erreur: string | null } {
  const parDefaut = { du: premierDuMois(aujourdHui), au: aujourdHui };
  if (du === undefined && au === undefined) return { periode: parDefaut, erreur: null };
  const d = typeof du === "string" ? du : "";
  const a = typeof au === "string" ? au : "";
  if (!estJourValide(d) || !estJourValide(a)) {
    return { periode: parDefaut, erreur: "Dates non reconnues : le mois en cours est affiché." };
  }
  if (d > a) return { periode: parDefaut, erreur: "La date de début est après la date de fin : le mois en cours est affiché." };
  if (joursEntre(d, a) >= DUREE_MAX_PERIODE_JOURS) {
    return { periode: parDefaut, erreur: "La période dépasse un an : le mois en cours est affiché. Choisissez une période plus courte." };
  }
  return { periode: { du: d, au: a }, erreur: null };
}
