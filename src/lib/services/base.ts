/**
 * Types et utilitaires communs aux services métier.
 * Les services reçoivent la connexion en paramètre (pas d'import « server-only ») :
 * ils sont appelés par les Server Actions et testés directement sur une base de test.
 */
import { getTableName, sql, type SQL } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import type { PgColumn } from "drizzle-orm/pg-core";
import * as schema from "@/db/schema";
import type { Acteur } from "@/domain/commande/machine";

export type BaseDeDonnees = NodePgDatabase<typeof schema>;
export type Transaction = Parameters<Parameters<BaseDeDonnees["transaction"]>[0]>[0];
export type Executeur = BaseDeDonnees | Transaction;

export type Refus = { ok: false; message: string; champ?: string };
export const refus = (message: string, champ?: string): Refus => ({ ok: false, message, champ });

/** Message unique pour « n'existe pas » ET « ne vous appartient pas » : on ne révèle pas l'existence. */
export const INTROUVABLE = "Commande introuvable.";

/**
 * Colonne de la requête EXTÉRIEURE dans une sous-requête corrélée, toujours préfixée par sa table.
 * Sans jointure, Drizzle écrit `"id"` sans préfixe : PostgreSQL le rattache alors à la table de la
 * sous-requête (`where "client_id" = "id"` compare commandes.id à commandes.client_id) et le résultat
 * est faux sans aucune erreur.
 */
export function colonneExterieure(colonne: PgColumn): SQL {
  const table = getTableName(colonne.table);
  // casing « snake_case » du projet : partenaireId -> partenaire_id
  const nom = colonne.keyAsName ? colonne.name.replace(/[A-Z]/g, (m) => `_${m.toLowerCase()}`) : colonne.name;
  if (!/^[a-z_][a-z0-9_]*$/.test(table) || !/^[a-z_][a-z0-9_]*$/.test(nom)) throw new Error(`identifiant inattendu : ${table}.${nom}`);
  return sql.raw(`"${table}"."${nom}"`);
}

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
