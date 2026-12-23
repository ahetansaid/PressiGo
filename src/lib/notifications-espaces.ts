import type { Role } from "@/domain/commande/machine";

/** Espaces qui reçoivent des notifications, et la racine de chacun (la page est `<racine>/notifications`). */
export const ESPACE_NOTIFICATIONS: Partial<Record<Role, string>> = {
  partenaire: "/partenaire",
  gestionnaire: "/gestion",
};
