"use server";

/**
 * Server Actions de l'espace gestion. Chacune relit la session (compte actif, rôle gestionnaire),
 * puis délègue au service, qui revérifie le pressing et l'état du paiement en transaction.
 */
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { acteurDe, lireUtilisateur } from "@/lib/dal";
import { traiterPaiement } from "@/lib/services/paiements";

export type EtatTraitement = { ok: false; message: string; champ?: string } | null;

export async function decider(_precedent: EtatTraitement, fd: FormData): Promise<EtatTraitement> {
  const u = await lireUtilisateur();
  if (!u || u.role !== "gestionnaire") return { ok: false, message: "Votre session a expiré. Reconnectez-vous puis recommencez." };

  const paiementId = String(fd.get("paiementId") ?? "");
  const type = String(fd.get("type") ?? "");
  let decision: unknown;
  if (type === "confirmer") decision = { type };
  else if (type === "rejeter") decision = { type, motif: String(fd.get("motif") ?? "") };
  else return { ok: false, message: "Action inconnue." };

  const r = await traiterPaiement(db, acteurDe(u), paiementId, decision);
  if (!r.ok) return { ok: false, message: r.message, champ: r.champ };

  revalidatePath("/gestion", "layout");
  // la carte traitée disparaît de la liste : le résultat s'affiche en bandeau sur la page rechargée
  const avance = r.statut === "confirme" ? r.avance : 0;
  redirect(`/gestion/paiements?traite=${r.statut}&montant=${r.montant}&avance=${avance}`);
}
