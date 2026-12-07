/**
 * Types et utilitaires communs aux services métier.
 * Les services reçoivent la connexion en paramètre (pas d'import « server-only ») :
 * ils sont appelés par les Server Actions et testés directement sur une base de test.
 */
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import * as schema from "@/db/schema";
import type { Acteur } from "@/domain/commande/machine";

export type BaseDeDonnees = NodePgDatabase<typeof schema>;
export type Transaction = Parameters<Parameters<BaseDeDonnees["transaction"]>[0]>[0];
export type Executeur = BaseDeDonnees | Transaction;

export type Refus = { ok: false; message: string; champ?: string };
export const refus = (message: string, champ?: string): Refus => ({ ok: false, message, champ });

/** Message unique pour « n'existe pas » ET « ne vous appartient pas » : on ne révèle pas l'existence. */
export const INTROUVABLE = "Commande introuvable.";

/** Trace dans le journal d'activité (table en ajout seul). */
export async function journaliser(
  ex: Executeur,
  acteur: Acteur,
  action: string,
  objetType: string,
  objetId: string,
  details: Record<string, unknown> = {},
): Promise<void> {
  await ex.insert(schema.journalAudit).values({
    pressingId: acteur.pressingId,
    auteurId: acteur.id,
    action,
    objetType,
    objetId,
    details,
  });
}
