"use server";

/**
 * Server Actions de l'espace partenaire. Chacune est un point d'entrée public (POST) :
 * elle relit la session via la DAL (compte actif, bon rôle), puis délègue au service métier,
 * qui refait toutes les vérifications d'appartenance. Aucune donnée de confiance ne vient du navigateur.
 */
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { jourLocal } from "@/domain/dates";
import { acteurDe, lireUtilisateur } from "@/lib/dal";
import { formaterFCFA } from "@/domain/montants";
import { creerClient, creerCommande, transitionner, type ClientCree } from "@/lib/services/commandes";
import { declarerPaiement } from "@/lib/services/paiements";

const SESSION_EXPIREE = "Votre session a expiré. Reconnectez-vous puis recommencez.";

async function partenaireConnecte() {
  const u = await lireUtilisateur();
  return u && u.role === "partenaire" ? acteurDe(u) : null;
}

/* ---------- carnet de clients ---------- */

export type EtatClient =
  | { ok: true; client: ClientCree; message: string }
  | { ok: false; message: string; champ?: string; valeurs: { nom: string; telephone: string; quartier: string } }
  | null;

export async function ajouterClient(_precedent: EtatClient, fd: FormData): Promise<EtatClient> {
  const valeurs = {
    nom: String(fd.get("nom") ?? ""),
    telephone: String(fd.get("telephone") ?? ""),
    quartier: String(fd.get("quartier") ?? ""),
  };
  const acteur = await partenaireConnecte();
  if (!acteur) return { ok: false, message: SESSION_EXPIREE, valeurs };

  const r = await creerClient(db, acteur, valeurs);
  if (!r.ok) return { ok: false, message: r.message, champ: r.champ, valeurs };
  revalidatePath("/partenaire/clients");
  return { ok: true, client: r.client, message: `${r.client.nom} a été ajouté à votre carnet.` };
}

/* ---------- prise de commande ---------- */

export type EtatCommande = { message: string } | null;

export async function enregistrerCommande(_precedent: EtatCommande, fd: FormData): Promise<EtatCommande> {
  const acteur = await partenaireConnecte();
  if (!acteur) return { message: SESSION_EXPIREE };

  let saisie: unknown;
  try {
    saisie = JSON.parse(String(fd.get("commande") ?? ""));
  } catch {
    return { message: "La commande n'a pas pu être lue. Rechargez la page et recommencez." };
  }

  const r = await creerCommande(db, acteur, saisie, jourLocal());
  if (!r.ok) return { message: r.message };

  revalidatePath("/partenaire");
  // hors de tout try/catch : redirect() interrompt l'action par une exception contrôlée
  redirect(`/partenaire/commandes/${r.id}?transmise=1`);
}

/* ---------- paiements au pressing ---------- */

export type EtatPaiementSaisi =
  | { ok: true; message: string }
  | { ok: false; message: string; champ?: string; valeurs: { montant: string; mode: string; reference: string } }
  | null;

export async function declarerMonPaiement(_precedent: EtatPaiementSaisi, fd: FormData): Promise<EtatPaiementSaisi> {
  const valeurs = {
    montant: String(fd.get("montant") ?? ""),
    mode: String(fd.get("mode") ?? ""),
    reference: String(fd.get("reference") ?? ""),
  };
  const acteur = await partenaireConnecte();
  if (!acteur) return { ok: false, message: SESSION_EXPIREE, valeurs };

  const r = await declarerPaiement(db, acteur, valeurs);
  if (!r.ok) return { ok: false, message: r.message, champ: r.champ, valeurs };
  revalidatePath("/partenaire/solde");
  return {
    ok: true,
    message: `Paiement de ${formaterFCFA(r.montant)} déclaré. Votre solde baissera dès que le gestionnaire l'aura confirmé.`,
  };
}

/* ---------- récupération, remise, annulation ---------- */

export type EtatAction = { ok: boolean; message: string } | null;

const SUCCES: Record<string, string> = {
  recuperer: "Récupération confirmée : les articles sont sous votre responsabilité jusqu'à la remise.",
  remettre_client: "Remise confirmée. La commande est clôturée.",
  annuler: "La commande a été annulée.",
};

export async function agirSurCommande(_precedent: EtatAction, fd: FormData): Promise<EtatAction> {
  const acteur = await partenaireConnecte();
  if (!acteur) return { ok: false, message: SESSION_EXPIREE };

  const commandeId = String(fd.get("commandeId") ?? "");
  const type = String(fd.get("type") ?? "");
  // le partenaire n'a accès qu'à ces trois actions ; la machine à états le revérifie
  let demande: unknown;
  if (type === "recuperer") demande = { type, piecesVerifiees: fd.getAll("piece").map(String) };
  else if (type === "remettre_client") demande = { type };
  else if (type === "annuler") demande = { type, motif: String(fd.get("motif") ?? "") };
  else return { ok: false, message: "Action inconnue." };

  const r = await transitionner(db, acteur, commandeId, demande);
  if (!r.ok) return { ok: false, message: r.message };

  revalidatePath("/partenaire");
  revalidatePath(`/partenaire/commandes/${commandeId}`);
  return { ok: true, message: SUCCES[type] };
}
