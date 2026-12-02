/**
 * Calculs de montants (document projet §3.2 et §5.1).
 * Tous les montants sont des entiers en francs CFA.
 */

export type LigneTarifee = {
  quantite: number;
  prixClientUnitaire: number;
  prixPressingUnitaire: number;
};

export type Montants = {
  /** dû par le client au partenaire */
  client: number;
  /** dû par le partenaire au pressing */
  pressing: number;
  /** marge du partenaire = client − pressing */
  marge: number;
  articles: number;
};

function entierPositif(n: number, nom: string): number {
  if (!Number.isInteger(n) || n < 0) throw new RangeError(`${nom} doit être un entier positif ou nul (reçu : ${n})`);
  return n;
}

/**
 * @param ajustementClient remise (négative) ou supplément (positif) accordé au client, tracé à part.
 *                         Il ne modifie jamais le montant dû au pressing.
 */
export function calculerMontants(lignes: LigneTarifee[], ajustementClient = 0): Montants {
  if (!Number.isInteger(ajustementClient)) throw new RangeError("L'ajustement doit être un entier");
  let client = 0;
  let pressing = 0;
  let articles = 0;
  for (const l of lignes) {
    const q = entierPositif(l.quantite, "quantite");
    client += q * entierPositif(l.prixClientUnitaire, "prixClientUnitaire");
    pressing += q * entierPositif(l.prixPressingUnitaire, "prixPressingUnitaire");
    articles += q;
  }
  client = Math.max(0, client + ajustementClient);
  return { client, pressing, marge: client - pressing, articles };
}

export type StatutReglement = "non_paye" | "partiel" | "paye";

/** Statut de règlement d'une commande à partir des paiements CONFIRMÉS qui lui sont affectés. */
export function statutReglement(montantPressing: number, confirme: number): StatutReglement {
  if (confirme <= 0) return montantPressing === 0 ? "paye" : "non_paye";
  return confirme >= montantPressing ? "paye" : "partiel";
}

/** Solde courant d'un partenaire : total dû au pressing − paiements confirmés. */
export function soldePartenaire(totalDu: number, paiementsConfirmes: number): number {
  return totalDu - paiementsConfirmes;
}

/** Formatage pour l'interface : « 38 500 F » (espace normale, lisible par les lecteurs d'écran). */
export function formaterFCFA(n: number): string {
  return `${Math.round(n).toLocaleString("fr-FR").replace(/[  ]/g, " ")} F`;
}
