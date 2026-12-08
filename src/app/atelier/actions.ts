"use server";

/**
 * Server Actions de l'atelier. Chacune relit la session (compte actif, rôle blanchisseur) puis
 * délègue au service, qui revérifie pressing, statut et pièces en base.
 */
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { etapeSuivante, ETAPES, type Etape } from "@/domain/commande/machine";
import { TAILLE_MAX_PHOTO } from "@/domain/incident";
import { LIBELLE_ETAPE } from "@/components/partenaire/etat-commande";
import { acteurDe, lireUtilisateur } from "@/lib/dal";
import { transitionner } from "@/lib/services/commandes";
import { declarerIncident } from "@/lib/services/incidents";
import { stockageParDefaut } from "@/lib/stockage";

const SESSION_EXPIREE = "Votre session a expiré. Reconnectez-vous puis recommencez.";

async function atelierConnecte() {
  const u = await lireUtilisateur();
  return u && u.role === "blanchisseur" ? acteurDe(u) : null;
}

function rafraichir(commandeId: string) {
  revalidatePath("/atelier");
  revalidatePath(`/atelier/commandes/${commandeId}`);
  revalidatePath("/atelier/remises");
}

export type EtatAction = { ok: boolean; message: string } | null;

/* ---------- réception ---------- */

export async function accuserReception(_p: EtatAction, fd: FormData): Promise<EtatAction> {
  const acteur = await atelierConnecte();
  if (!acteur) return { ok: false, message: SESSION_EXPIREE };
  const commandeId = String(fd.get("commandeId") ?? "");

  let controle: { verdicts?: unknown; commentaires?: unknown };
  try {
    controle = JSON.parse(String(fd.get("controle") ?? ""));
  } catch {
    return { ok: false, message: "Le contrôle n'a pas pu être lu. Rechargez la page et recommencez." };
  }
  const r = await transitionner(db, acteur, commandeId, { type: "receptionner", verdicts: controle.verdicts, commentaires: controle.commentaires });
  if (!r.ok) return { ok: false, message: r.message };

  rafraichir(commandeId);
  redirect(`/atelier/commandes/${commandeId}?recue=1`);
}

/* ---------- étapes ---------- */

export async function validerEtape(_p: EtatAction, fd: FormData): Promise<EtatAction> {
  const acteur = await atelierConnecte();
  if (!acteur) return { ok: false, message: SESSION_EXPIREE };
  const commandeId = String(fd.get("commandeId") ?? "");
  const etape = String(fd.get("etape") ?? "");

  const r = await transitionner(db, acteur, commandeId, { type: "valider_etape", etape });
  if (!r.ok) return { ok: false, message: r.message };

  rafraichir(commandeId);
  const faite = ETAPES.includes(etape as Etape) ? LIBELLE_ETAPE[etape as Etape] : "Étape";
  const suite = ETAPES.includes(etape as Etape) ? etapeSuivante(etape as Etape) : null;
  return {
    ok: true,
    message: suite ? `${faite} terminé : la commande passe au ${LIBELLE_ETAPE[suite].toLowerCase()}.` : "Rangement terminé : la commande est prête, le partenaire peut venir la récupérer.",
  };
}

export async function reporterTraitement(_p: EtatAction, fd: FormData): Promise<EtatAction> {
  const acteur = await atelierConnecte();
  if (!acteur) return { ok: false, message: SESSION_EXPIREE };
  const commandeId = String(fd.get("commandeId") ?? "");

  const r = await transitionner(db, acteur, commandeId, { type: "reporter", motif: String(fd.get("motif") ?? "") });
  if (!r.ok) return { ok: false, message: r.message };

  rafraichir(commandeId);
  return { ok: true, message: "Traitement reporté. La commande reste dans la colonne Étiquetage, signalée comme reportée." };
}

/* ---------- incidents ---------- */

export type ValeursIncident = { commandeId: string; pieceId: string; type: string; description: string };
export type EtatIncident = { ok: false; message: string; champ?: string; valeurs: ValeursIncident } | null;

export async function enregistrerIncident(_p: EtatIncident, fd: FormData): Promise<EtatIncident> {
  const valeurs: ValeursIncident = {
    commandeId: String(fd.get("commandeId") ?? ""),
    pieceId: String(fd.get("pieceId") ?? ""),
    type: String(fd.get("type") ?? ""),
    description: String(fd.get("description") ?? ""),
  };
  const acteur = await atelierConnecte();
  if (!acteur) return { ok: false, message: SESSION_EXPIREE, valeurs };

  let photo: Uint8Array | null = null;
  const fichier = fd.get("photo");
  if (fichier instanceof File && fichier.size > 0) {
    // contrôle de taille avant toute lecture du contenu
    if (fichier.size > TAILLE_MAX_PHOTO) {
      return { ok: false, message: "La photo est trop lourde (3 Mo au plus). Reprenez-la ou choisissez-en une autre.", champ: "photo", valeurs };
    }
    photo = new Uint8Array(await fichier.arrayBuffer());
  }

  const r = await declarerIncident(db, acteur, valeurs, photo, stockageParDefaut());
  if (!r.ok) return { ok: false, message: r.message, champ: r.champ, valeurs };

  rafraichir(valeurs.commandeId);
  revalidatePath("/atelier/incidents");
  redirect(`/atelier/incidents?declare=${encodeURIComponent(r.numero)}`);
}
