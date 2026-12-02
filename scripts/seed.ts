/**
 * Données de démonstration (développement uniquement) : npm run db:seed
 * - un pressing, le catalogue du prototype, un compte par profil ;
 * - mot de passe commun tiré au hasard, affiché une seule fois (ou SEED_MOT_DE_PASSE si défini).
 * Relançable : ne recrée rien si le pressing de démonstration existe déjà.
 */
import "dotenv/config";
import { randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "../src/db/schema";
import { creerCompte } from "../src/lib/comptes";
import type { Role } from "../src/domain/commande/machine";

if (process.env.NODE_ENV === "production") {
  console.error("Refusé : le script de démonstration ne tourne jamais en production.");
  process.exit(1);
}

const NOM_PRESSING = "Pressing de démonstration";

const CATALOGUE: [code: string, nom: string, client: number, pressing: number][] = [
  ["CHEMISE", "Chemise", 500, 350],
  ["PANTALON", "Pantalon", 700, 500],
  ["BOUBOU", "Boubou bazin", 2500, 1800],
  ["DRAP", "Drap", 1000, 700],
  ["COSTUME", "Costume 2 pièces", 3000, 2200],
  ["ROBE", "Robe", 1500, 1050],
  ["VESTE", "Veste", 1200, 850],
  ["COUETTE", "Couette", 3500, 2600],
  ["SCOLAIRE", "Tenue scolaire", 600, 400],
  ["RIDEAU", "Rideau (le mètre)", 1500, 1000],
];

const COMPTES: { nom: string; telephone: string; role: Role; zone?: string }[] = [
  { nom: "Arnaud Dossa", telephone: "01 90 00 00 01", role: "admin" },
  { nom: "Gisèle Bio", telephone: "01 90 00 00 02", role: "gestionnaire" },
  { nom: "Chantal Houngbo", telephone: "01 90 00 00 03", role: "blanchisseur" },
  { nom: "Rodrigue Agbo", telephone: "01 90 00 00 04", role: "partenaire", zone: "Cadjèhoun" },
  { nom: "Aïcha Sanni", telephone: "01 90 00 00 05", role: "partenaire", zone: "Akpakpa" },
];

async function main() {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const db = drizzle({ client: pool, schema, casing: "snake_case" });
  try {
    const existant = await db.select({ id: schema.pressings.id }).from(schema.pressings).where(eq(schema.pressings.nom, NOM_PRESSING)).limit(1);
    if (existant.length) {
      console.log("Données de démonstration déjà présentes : rien à faire.");
      return;
    }

    const motDePasse = process.env.SEED_MOT_DE_PASSE ?? randomBytes(9).toString("base64url");
    const [p] = await db
      .insert(schema.pressings)
      .values({ nom: NOM_PRESSING, telephone: "+2290121304050", adresse: "Cotonou, Cadjèhoun" })
      .returning({ id: schema.pressings.id });

    await db.insert(schema.articlesCatalogue).values(CATALOGUE.map(([code, nom, prixClient, prixPressing]) => ({ pressingId: p.id, code, nom, prixClient, prixPressing })));

    for (const c of COMPTES) await creerCompte(db, { ...c, pressingId: p.id, motDePasse });

    console.log("\nDonnées de démonstration créées.");
    console.log(`Mot de passe commun (affiché une seule fois) : ${motDePasse}\n`);
    console.table(COMPTES.map((c) => ({ profil: c.role, nom: c.nom, telephone: c.telephone })));
  } finally {
    await pool.end();
  }
}

main().catch((e) => {
  console.error("Échec du script de démonstration :", e instanceof Error ? e.message : e);
  process.exit(1);
});
