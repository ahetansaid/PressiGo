/**
 * Machine à états d'une commande (ADR-001 §4).
 *
 * Fonctions pures, sans accès à la base : la couche serveur charge la commande,
 * appelle `appliquer`, puis enregistre le nouvel état et l'événement dans une transaction.
 */

export const ETAPES = ["etiquetage", "lavage", "tri", "repassage", "rangement"] as const;
export type Etape = (typeof ETAPES)[number];

export const STATUTS = [
  "transmise",
  "en_traitement",
  "prete",
  "remise_partenaire",
  "cloturee",
  "annulee",
] as const;
export type StatutCommande = (typeof STATUTS)[number];

export type Role = "admin" | "partenaire" | "blanchisseur" | "gestionnaire";

export type Acteur = {
  id: string;
  role: Role;
  pressingId: string;
};

export type EtatCommande = {
  id: string;
  pressingId: string;
  partenaireId: string;
  statut: StatutCommande;
  etape: Etape | null;
};

export type Verdict = "conforme" | "ecart";

export type Action =
  | { type: "receptionner"; verdicts: Record<string, Verdict>; piecesAttendues: string[] }
  | { type: "valider_etape"; etape: Etape }
  | { type: "reporter"; motif: string }
  | { type: "recuperer"; piecesVerifiees: string[]; piecesAttendues: string[] }
  | { type: "remettre_client" }
  | { type: "annuler"; motif: string };

export type Evenement = {
  commandeId: string;
  pressingId: string;
  auteurId: string;
  action: Action["type"];
  deStatut: StatutCommande;
  versStatut: StatutCommande;
  deEtape: Etape | null;
  versEtape: Etape | null;
  ecarts: number;
  observation: string | null;
};

/** Codes d'erreur stables (pour les tests et le journal) + message clair pour l'interface. */
export type CodeRefus =
  | "autre_pressing"
  | "role_non_autorise"
  | "pas_votre_commande"
  | "statut_incompatible"
  | "etape_incorrecte"
  | "verification_incomplete"
  | "motif_obligatoire";

export type Resultat =
  | { ok: true; etat: EtatCommande; evenement: Evenement }
  | { ok: false; code: CodeRefus; message: string };

const MESSAGES: Record<CodeRefus, string> = {
  autre_pressing: "Cette commande appartient à un autre pressing.",
  role_non_autorise: "Votre profil ne permet pas cette action.",
  pas_votre_commande: "Cette commande est suivie par un autre partenaire.",
  statut_incompatible: "Cette action n'est pas possible à ce stade de la commande.",
  etape_incorrecte: "Validez les étapes dans l'ordre : étiquetage, lavage, tri, repassage, rangement.",
  verification_incomplete: "Vérifiez chaque article avant de confirmer.",
  motif_obligatoire: "Indiquez la raison en quelques mots.",
};

const refus = (code: CodeRefus): Resultat => ({ ok: false, code, message: MESSAGES[code] });

/** Qui peut déclencher quoi. L'admin n'opère pas l'atelier : il ne peut qu'annuler. */
const ROLES_AUTORISES: Record<Action["type"], Role[]> = {
  receptionner: ["blanchisseur"],
  valider_etape: ["blanchisseur"],
  reporter: ["blanchisseur"],
  recuperer: ["partenaire"],
  remettre_client: ["partenaire"],
  annuler: ["partenaire", "admin"],
};

export function etapeSuivante(etape: Etape): Etape | null {
  const i = ETAPES.indexOf(etape);
  return i < ETAPES.length - 1 ? ETAPES[i + 1] : null;
}

function couvreToutes(attendues: string[], fournies: Iterable<string>): boolean {
  const set = new Set(fournies);
  return attendues.length > 0 && attendues.every((p) => set.has(p));
}

export function appliquer(etat: EtatCommande, action: Action, acteur: Acteur): Resultat {
  if (acteur.pressingId !== etat.pressingId) return refus("autre_pressing");
  if (!ROLES_AUTORISES[action.type].includes(acteur.role)) return refus("role_non_autorise");
  if (acteur.role === "partenaire" && acteur.id !== etat.partenaireId) return refus("pas_votre_commande");

  const suite = (statut: StatutCommande, etape: Etape | null, ecarts = 0, observation: string | null = null): Resultat => ({
    ok: true,
    etat: { ...etat, statut, etape },
    evenement: {
      commandeId: etat.id,
      pressingId: etat.pressingId,
      auteurId: acteur.id,
      action: action.type,
      deStatut: etat.statut,
      versStatut: statut,
      deEtape: etat.etape,
      versEtape: etape,
      ecarts,
      observation,
    },
  });

  switch (action.type) {
    case "receptionner": {
      if (etat.statut !== "transmise") return refus("statut_incompatible");
      if (!couvreToutes(action.piecesAttendues, Object.keys(action.verdicts))) return refus("verification_incomplete");
      const ecarts = action.piecesAttendues.filter((p) => action.verdicts[p] === "ecart").length;
      return suite("en_traitement", "etiquetage", ecarts);
    }
    case "valider_etape": {
      if (etat.statut !== "en_traitement" || etat.etape === null) return refus("statut_incompatible");
      if (action.etape !== etat.etape) return refus("etape_incorrecte");
      const prochaine = etapeSuivante(etat.etape);
      return prochaine ? suite("en_traitement", prochaine) : suite("prete", null);
    }
    case "reporter": {
      if (etat.statut !== "en_traitement" || etat.etape !== "etiquetage") return refus("statut_incompatible");
      if (!action.motif.trim()) return refus("motif_obligatoire");
      return suite("en_traitement", "etiquetage", 0, action.motif.trim());
    }
    case "recuperer": {
      if (etat.statut !== "prete") return refus("statut_incompatible");
      if (!couvreToutes(action.piecesAttendues, action.piecesVerifiees)) return refus("verification_incomplete");
      return suite("remise_partenaire", null);
    }
    case "remettre_client": {
      if (etat.statut !== "remise_partenaire") return refus("statut_incompatible");
      return suite("cloturee", null);
    }
    case "annuler": {
      if (etat.statut !== "transmise") return refus("statut_incompatible");
      if (!action.motif.trim()) return refus("motif_obligatoire");
      return suite("annulee", null, 0, action.motif.trim());
    }
  }
}
