import type { Role } from "./commande/machine";

export const ROLES: readonly Role[] = ["admin", "partenaire", "blanchisseur", "gestionnaire"];

/** Espace d'accueil de chaque profil. */
export const ESPACE_PAR_ROLE: Record<Role, "/partenaire" | "/atelier" | "/gestion" | "/admin"> = {
  partenaire: "/partenaire",
  blanchisseur: "/atelier",
  gestionnaire: "/gestion",
  admin: "/admin",
};

export const LIBELLE_ROLE: Record<Role, string> = {
  partenaire: "Partenaire",
  blanchisseur: "Blanchisseur",
  gestionnaire: "Gestionnaire",
  admin: "Administrateur",
};

export function estRole(v: unknown): v is Role {
  return typeof v === "string" && (ROLES as readonly string[]).includes(v);
}

/** Chaque espace n'est ouvert qu'à son profil : un partenaire n'entre ni à l'atelier ni en gestion. */
export function peutOuvrir(role: Role, chemin: string): boolean {
  const espace = ESPACE_PAR_ROLE[role];
  return chemin === espace || chemin.startsWith(`${espace}/`);
}
