/**
 * Limitation d'essais côté serveur, pour les opérations que la limitation HTTP de Better Auth
 * ne voit pas (appels serveur à serveur). Compteur en base (table limites_debit), par clé.
 */
import { eq, sql } from "drizzle-orm";
import * as schema from "@/db/schema";
import type { BaseDeDonnees } from "./base";

export type Limite = { essais: number; fenetreMs: number };

/** Vrai si la clé a épuisé ses essais dans la fenêtre en cours. */
export async function estBloque(db: BaseDeDonnees, cle: string, l: Limite, maintenant = Date.now()): Promise<boolean> {
  const [r] = await db.select().from(schema.limitesDebit).where(eq(schema.limitesDebit.key, cle)).limit(1);
  return !!r && maintenant - r.lastRequest < l.fenetreMs && r.count >= l.essais;
}

/** Compte un échec ; repart de 1 si la fenêtre précédente est écoulée. Atomique (upsert). */
export async function compterEchec(db: BaseDeDonnees, cle: string, l: Limite, maintenant = Date.now()): Promise<void> {
  await db
    .insert(schema.limitesDebit)
    .values({ key: cle, count: 1, lastRequest: maintenant })
    .onConflictDoUpdate({
      target: schema.limitesDebit.key,
      set: {
        count: sql`case when ${maintenant} - ${schema.limitesDebit.lastRequest} >= ${l.fenetreMs} then 1 else ${schema.limitesDebit.count} + 1 end`,
        lastRequest: sql`case when ${maintenant} - ${schema.limitesDebit.lastRequest} >= ${l.fenetreMs} then ${maintenant} else ${schema.limitesDebit.lastRequest} end`,
      },
    });
}

export async function effacer(db: BaseDeDonnees, cle: string): Promise<void> {
  await db.delete(schema.limitesDebit).where(eq(schema.limitesDebit.key, cle));
}
