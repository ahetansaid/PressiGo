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

/** Une seule lecture de session par requête, même si plusieurs composants la demandent. */
export const lireUtilisateur = cache(async (): Promise<UtilisateurCourant | null> => {
  const session = await auth.api.getSession({ headers: await headers() });
  const u = session?.user;
  if (!u || !estRole(u.role) || !u.actif) return null;
  return { id: u.id, nom: u.name, role: u.role, pressingId: u.pressingId };
});

/** Exige une session et l'un des rôles donnés ; sinon renvoie vers la connexion. */
export async function exigerUtilisateur(roles: readonly Role[]): Promise<UtilisateurCourant> {
  const u = await lireUtilisateur();
  if (!u) redirect("/connexion");
  if (!roles.includes(u.role)) redirect("/connexion?refus=1");
  return u;
}

/** Acteur des règles métier, dérivé de la session. */
export function acteurDe(u: UtilisateurCourant): Acteur {
  return { id: u.id, role: u.role, pressingId: u.pressingId };
}
