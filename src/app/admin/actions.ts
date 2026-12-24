"use server";

/**
 * Server Actions de l'administration. Chacune relit la session (compte actif, rôle admin,
 * mot de passe non provisoire), puis délègue au service, qui revérifie le pressing.
 * Les mots de passe provisoires ne sont renvoyés qu'à l'écran de l'administrateur, une fois.
 */
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { acteurDe, lireUtilisateur } from "@/lib/dal";
import {
  changerActivationCompte,
  changerArticleActif,
  creerArticle,
  creerCompteAdmin,
  modifierArticle,
  modifierCompte,
  modifierReglages,
  reinitialiserMotDePasse,
} from "@/lib/services/admin";

const SESSION_EXPIREE = "Votre session a expiré. Reconnectez-vous puis recommencez.";

async function adminConnecte() {
  const u = await lireUtilisateur();
  return u && u.role === "admin" ? acteurDe(u) : null;
}

const texte = (fd: FormData, cle: string) => String(fd.get(cle) ?? "");

/* ---------- comptes ---------- */

export type EtatCompte =
  | { ok: true; message: string; motDePasse?: string; nom?: string }
  | { ok: false; message: string; champ?: string; valeurs: Record<string, string> }
  | null;

export async function nouveauCompte(_p: EtatCompte, fd: FormData): Promise<EtatCompte> {
  const valeurs = { nom: texte(fd, "nom"), telephone: texte(fd, "telephone"), role: texte(fd, "role"), zone: texte(fd, "zone") };
  const a = await adminConnecte();
  if (!a) return { ok: false, message: SESSION_EXPIREE, valeurs };
  const r = await creerCompteAdmin(db, a, valeurs);
  if (!r.ok) return { ok: false, message: r.message, champ: r.champ, valeurs };
  revalidatePath("/admin", "layout");
  return { ok: true, message: `Compte de ${r.nom} créé.`, motDePasse: r.motDePasse, nom: r.nom };
}

export async function enregistrerCompte(_p: EtatCompte, fd: FormData): Promise<EtatCompte> {
  const valeurs = { nom: texte(fd, "nom"), telephone: texte(fd, "telephone"), zone: texte(fd, "zone") };
  const a = await adminConnecte();
  if (!a) return { ok: false, message: SESSION_EXPIREE, valeurs };
  const r = await modifierCompte(db, a, texte(fd, "id"), valeurs);
  if (!r.ok) return { ok: false, message: r.message, champ: r.champ, valeurs };
  revalidatePath("/admin", "layout");
  return { ok: true, message: `Modifications enregistrées pour ${r.nom}.` };
}

export async function activerCompte(_p: EtatCompte, fd: FormData): Promise<EtatCompte> {
  const a = await adminConnecte();
  if (!a) return { ok: false, message: SESSION_EXPIREE, valeurs: {} };
  const r = await changerActivationCompte(db, a, texte(fd, "id"), texte(fd, "actif") === "1");
  if (!r.ok) return { ok: false, message: r.message, valeurs: {} };
  revalidatePath("/admin", "layout");
  return { ok: true, message: r.actif ? `Le compte de ${r.nom} est réactivé.` : `Le compte de ${r.nom} est suspendu : ses sessions ouvertes sont fermées.` };
}

export async function nouveauMotDePasse(_p: EtatCompte, fd: FormData): Promise<EtatCompte> {
  const a = await adminConnecte();
  if (!a) return { ok: false, message: SESSION_EXPIREE, valeurs: {} };
  const r = await reinitialiserMotDePasse(db, a, texte(fd, "id"));
  if (!r.ok) return { ok: false, message: r.message, valeurs: {} };
  revalidatePath("/admin", "layout");
  return { ok: true, message: `Nouveau mot de passe provisoire pour ${r.nom}. Ses sessions ouvertes sont fermées.`, motDePasse: r.motDePasse, nom: r.nom };
}

/* ---------- catalogue ---------- */

export type EtatArticle = { ok: true; message: string } | { ok: false; message: string; champ?: string; valeurs: Record<string, string> } | null;

export async function nouvelArticle(_p: EtatArticle, fd: FormData): Promise<EtatArticle> {
  const valeurs = { code: texte(fd, "code"), nom: texte(fd, "nom"), prixClient: texte(fd, "prixClient"), prixPressing: texte(fd, "prixPressing") };
  const a = await adminConnecte();
  if (!a) return { ok: false, message: SESSION_EXPIREE, valeurs };
  const r = await creerArticle(db, a, valeurs);
  if (!r.ok) return { ok: false, message: r.message, champ: r.champ, valeurs };
  revalidatePath("/admin", "layout");
  return { ok: true, message: `« ${r.nom} » ajouté au catalogue. Les partenaires le voient dès leur prochaine commande.` };
}

export async function enregistrerArticle(_p: EtatArticle, fd: FormData): Promise<EtatArticle> {
  const valeurs = { code: texte(fd, "code"), nom: texte(fd, "nom"), prixClient: texte(fd, "prixClient"), prixPressing: texte(fd, "prixPressing") };
  const a = await adminConnecte();
  if (!a) return { ok: false, message: SESSION_EXPIREE, valeurs };
  const r = await modifierArticle(db, a, texte(fd, "id"), valeurs);
  if (!r.ok) return { ok: false, message: r.message, champ: r.champ, valeurs };
  revalidatePath("/admin", "layout");
  redirect(`/admin/catalogue?modifie=${encodeURIComponent(texte(fd, "id"))}`);
}

export async function activerArticle(_p: EtatArticle, fd: FormData): Promise<EtatArticle> {
  const a = await adminConnecte();
  if (!a) return { ok: false, message: SESSION_EXPIREE, valeurs: {} };
  const r = await changerArticleActif(db, a, texte(fd, "id"), texte(fd, "actif") === "1");
  if (!r.ok) return { ok: false, message: r.message, valeurs: {} };
  revalidatePath("/admin", "layout");
  return { ok: true, message: r.actif ? `« ${r.nom} » est de nouveau proposé aux partenaires.` : `« ${r.nom} » est retiré : il n'est plus proposé pour les nouvelles commandes.` };
}

/* ---------- réglages ---------- */

export type EtatReglages = { ok: true; message: string } | { ok: false; message: string; champ?: string; valeurs: Record<string, string> } | null;

export async function enregistrerReglages(_p: EtatReglages, fd: FormData): Promise<EtatReglages> {
  const cles = ["nom", "telephone", "adresse", "seuilSoldePartenaire", "delaiEtapeBloqueeHeures", "delaiStandardHeures"] as const;
  const valeurs = Object.fromEntries(cles.map((c) => [c, texte(fd, c)]));
  const a = await adminConnecte();
  if (!a) return { ok: false, message: SESSION_EXPIREE, valeurs };
  const r = await modifierReglages(db, a, valeurs);
  if (!r.ok) return { ok: false, message: r.message, champ: r.champ, valeurs };
  revalidatePath("/", "layout");
  return { ok: true, message: "Réglages enregistrés. Ils s'appliquent tout de suite." };
}
