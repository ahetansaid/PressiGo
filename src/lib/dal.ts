import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { auth } from "./auth";
import { estRole } from "@/domain/roles";
import type { Acteur, Role } from "@/domain/commande/machine";

/**
 * Couche d'accès aux données (DAL) : SEUL endroit qui lit la session.
 * Chaque page protégée et chaque Server Action passe par ici ; on ne fait jamais confiance au navigateur.
 * Lit la requête : à appeler à l'intérieur d'un <Suspense> (Cache Components).
 */
export type UtilisateurCourant = {
  id: string;
  nom: string;
  role: Role;
  pressingId: string;
};

type LectureSession = { utilisateur: UtilisateurCourant; provisoire: boolean };

/** Une seule lecture de session par requête, même si plusieurs composants la demandent. */
const lireSession = cache(async (): Promise<LectureSession | null> => {
  const session = await auth.api.getSession({ headers: await headers() });
  const u = session?.user;
  if (!u || !estRole(u.role) || !u.actif) return null;
  return {
    utilisateur: { id: u.id, nom: u.name, role: u.role, pressingId: u.pressingId },
    provisoire: u.motDePasseAChanger === true,
  };
});

/**
 * Utilisateur pleinement connecté. Un compte au mot de passe provisoire n'est PAS considéré
 * comme connecté : ni page ni Server Action ne lui répond tant qu'il n'a pas choisi le sien.
 */
export const lireUtilisateur = cache(async (): Promise<UtilisateurCourant | null> => {
  const s = await lireSession();
  return s && !s.provisoire ? s.utilisateur : null;
});

/** Exige une session et l'un des rôles donnés ; sinon renvoie vers la connexion. */
export async function exigerUtilisateur(roles: readonly Role[]): Promise<UtilisateurCourant> {
  const s = await lireSession();
  if (!s) redirect("/connexion");
  if (s.provisoire) redirect("/compte/mot-de-passe");
  if (!roles.includes(s.utilisateur.role)) redirect("/connexion?refus=1");
  return s.utilisateur;
}

/** Pour la seule page de changement de mot de passe : accepte aussi un mot de passe provisoire. */
export async function exigerSessionPourMotDePasse(): Promise<LectureSession> {
  const s = await lireSession();
  if (!s) redirect("/connexion");
  return s;
}

/** Même lecture, sans redirection : pour la Server Action de changement de mot de passe. */
export const lireSessionPourMotDePasse = lireSession;

/** Acteur des règles métier, dérivé de la session. */
export function acteurDe(u: UtilisateurCourant): Acteur {
  return { id: u.id, role: u.role, pressingId: u.pressingId };
}
