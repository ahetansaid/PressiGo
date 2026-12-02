/**
 * Création de comptes par l'administrateur (et par le script de démonstration).
 * Pas d'import « server-only » ici, pour que le script de démonstration puisse s'en servir ;
 * l'appelant fournit la connexion à la base.
 */
import { hashPassword } from "better-auth/crypto";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import { comptesAuth, utilisateurs } from "@/db/schema";
import type { Role } from "@/domain/commande/machine";
import { normaliserTelephone } from "@/domain/telephone";

export type NouveauCompte = {
  pressingId: string;
  nom: string;
  telephone: string;
  role: Role;
  motDePasse: string;
  email?: string;
  zone?: string;
};

/** Adresse technique non routable (domaine réservé « .invalid ») quand la personne n'a pas d'e-mail. */
export function emailTechnique(e164: string): string {
  return `${e164.replace("+", "")}@comptes.pressigo.invalid`;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function creerCompte(db: NodePgDatabase<any>, c: NouveauCompte): Promise<string> {
  const tel = normaliserTelephone(c.telephone);
  if (!tel.ok) throw new Error(tel.message);
  if (c.motDePasse.length < 10) throw new Error("Le mot de passe doit contenir au moins 10 caractères.");

  const motDePasseHache = await hashPassword(c.motDePasse);
  return db.transaction(async (tx) => {
    const [u] = await tx
      .insert(utilisateurs)
      .values({
        pressingId: c.pressingId,
        nom: c.nom.trim(),
        telephone: tel.e164,
        email: c.email?.trim().toLowerCase() || emailTechnique(tel.e164),
        role: c.role,
        zone: c.zone ?? null,
      })
      .returning({ id: utilisateurs.id });
    await tx.insert(comptesAuth).values({
      id: crypto.randomUUID(),
      accountId: u.id,
      providerId: "credential",
      userId: u.id,
      password: motDePasseHache,
    });
    return u.id;
  });
}
