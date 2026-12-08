/**
 * Base PostgreSQL jetable pour les tests d'intégration : `<base>_test_<suffixe>`,
 * supprimée, recréée et migrée à chaque exécution. Un suffixe par fichier de test,
 * pour que les fichiers puissent tourner en parallèle sans se marcher dessus.
 */
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Client, Pool } from "pg";
import * as schema from "@/db/schema";
import type { Acteur } from "@/domain/commande/machine";
import type { BaseDeDonnees } from "./base";

export function urlDeTest(url: string, suffixe: string): string {
  if (!/^[a-z]+$/.test(suffixe)) throw new Error("suffixe de base de test invalide");
  const u = new URL(url);
  u.pathname = `${u.pathname.replace(/^\//, "")}_test_${suffixe}`;
  // garde-fou : on ne supprime jamais une base qui ne serait pas une base de test
  if (!/_test_[a-z]+$/.test(u.pathname)) throw new Error("garde-fou : la base de test doit finir par _test_<suffixe>");
  return u.toString();
}

export async function creerBaseDeTest(urlApp: string, suffixe: string): Promise<{ db: BaseDeDonnees; pool: Pool }> {
  const urlTest = urlDeTest(urlApp, suffixe);
  const nomBase = new URL(urlTest).pathname.slice(1);
  const admin = new Client({ connectionString: urlApp });
  await admin.connect();
  try {
    await admin.query(`drop database if exists "${nomBase}" with (force)`);
    await admin.query(`create database "${nomBase}"`);
  } finally {
    await admin.end();
  }
  const pool = new Pool({ connectionString: urlTest, max: 12 });
  const db = drizzle({ client: pool, schema, casing: "snake_case" });
  await migrate(db, { migrationsFolder: "drizzle" });
  return { db, pool };
}

/** Crée un utilisateur de test et renvoie l'acteur correspondant. */
export async function creerPersonne(db: BaseDeDonnees, pressingId: string, role: Acteur["role"], tel: string): Promise<Acteur> {
  const [u] = await db
    .insert(schema.utilisateurs)
    .values({ pressingId, nom: `${role} ${tel}`, telephone: `+22901${tel}`, email: `${tel}@test.invalid`, role })
    .returning({ id: schema.utilisateurs.id });
  return { id: u.id, role, pressingId };
}
