"use server";

/**
 * Server Actions de l'espace gestion. Chacune relit la session (compte actif, rôle gestionnaire),
 * puis délègue au service, qui revérifie le pressing et l'état du paiement en transaction.
 */
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { acteurDe, lireUtilisateur } from "@/lib/dal";
import { formaterFCFA } from "@/domain/montants";
import { enregistrerDepense } from "@/lib/services/finances";
import { traiterIncident } from "@/lib/services/incidents";
import { envoyerRappelSolde, traiterPaiement } from "@/lib/services/paiements";

export type EtatTraitement = { ok: false; message: string; champ?: string } | null;

const SESSION_EXPIREE = "Votre session a expiré. Reconnectez-vous puis recommencez.";

async function gestionnaireConnecte() {
  const u = await lireUtilisateur();
  return u && u.role === "gestionnaire" ? acteurDe(u) : null;
}

export async function decider(_precedent: EtatTraitement, fd: FormData): Promise<EtatTraitement> {
  const acteur = await gestionnaireConnecte();
  if (!acteur) return { ok: false, message: SESSION_EXPIREE };

  const paiementId = String(fd.get("paiementId") ?? "");
  const type = String(fd.get("type") ?? "");
  let decision: unknown;
  if (type === "confirmer") decision = { type };
  else if (type === "rejeter") decision = { type, motif: String(fd.get("motif") ?? "") };
  else return { ok: false, message: "Action inconnue." };

  const r = await traiterPaiement(db, acteur, paiementId, decision);
  if (!r.ok) return { ok: false, message: r.message, champ: r.champ };

  revalidatePath("/gestion", "layout");
  // la carte traitée disparaît de la liste : le résultat s'affiche en bandeau sur la page rechargée
  const avance = r.statut === "confirme" ? r.avance : 0;
  redirect(`/gestion/paiements?traite=${r.statut}&montant=${r.montant}&avance=${avance}`);
}

/* ---------- incidents ---------- */

export type EtatIncident = { ok: false; message: string; champ?: string; valeurs: { note: string; montant: string } } | null;

export async function decisionIncident(_precedent: EtatIncident, fd: FormData): Promise<EtatIncident> {
  const valeurs = { note: String(fd.get("note") ?? ""), montant: String(fd.get("montant") ?? "") };
  const acteur = await gestionnaireConnecte();
  if (!acteur) return { ok: false, message: SESSION_EXPIREE, valeurs };

  const statut = String(fd.get("statut") ?? "");
  const saisie = statut === "indemnise" ? { statut, note: valeurs.note, montant: valeurs.montant } : { statut, note: valeurs.note };
  const r = await traiterIncident(db, acteur, String(fd.get("incidentId") ?? ""), saisie);
  if (!r.ok) return { ok: false, message: r.message, champ: r.champ, valeurs };

  revalidatePath("/gestion", "layout");
  redirect(`/gestion/incidents?traite=${r.statut}&numero=${encodeURIComponent(r.numero)}`);
}

/* ---------- dépenses ---------- */

export type EtatDepense =
  | { ok: true; message: string }
  | { ok: false; message: string; champ?: string; valeurs: Record<"categorie" | "libelle" | "montant" | "dateDepense", string> }
  | null;

export async function nouvelleDepense(_precedent: EtatDepense, fd: FormData): Promise<EtatDepense> {
  const valeurs = {
    categorie: String(fd.get("categorie") ?? ""),
    libelle: String(fd.get("libelle") ?? ""),
    montant: String(fd.get("montant") ?? ""),
    dateDepense: String(fd.get("dateDepense") ?? ""),
  };
  const acteur = await gestionnaireConnecte();
  if (!acteur) return { ok: false, message: SESSION_EXPIREE, valeurs };
  const r = await enregistrerDepense(db, acteur, valeurs);
  if (!r.ok) return { ok: false, message: r.message, champ: r.champ, valeurs };
  revalidatePath("/gestion", "layout");
  return { ok: true, message: `Dépense de ${formaterFCFA(r.montant)} enregistrée.` };
}

/* ---------- rappel de solde ---------- */

export type EtatRappel = { ok: boolean; message: string } | null;

export async function rappelerSolde(_precedent: EtatRappel, fd: FormData): Promise<EtatRappel> {
  const acteur = await gestionnaireConnecte();
  if (!acteur) return { ok: false, message: SESSION_EXPIREE };
  const r = await envoyerRappelSolde(db, acteur, String(fd.get("partenaireId") ?? ""));
  if (!r.ok) return { ok: false, message: r.message };
  return { ok: true, message: `Rappel envoyé à ${r.partenaire} (${formaterFCFA(r.solde)}).` };
}
