import "server-only";
import { attachDatabasePool } from "@vercel/functions";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL manquante : copiez .env.example vers .env");

// Une seule pool par processus, y compris pendant le rechargement à chaud en développement.
const globalPourPool = globalThis as unknown as { pressingPool?: Pool };
const pool =
  globalPourPool.pressingPool ??
  new Pool({
    connectionString: url,
    // Sur Vercel, chaque instance garde peu de connexions : c'est le pooler de Neon
    // (adresse « -pooler ») qui mutualise. En local, la base Docker accepte davantage.
    max: process.env.VERCEL ? 5 : 10,
    idleTimeoutMillis: process.env.VERCEL ? 5_000 : 10_000,
  });
if (process.env.NODE_ENV !== "production") globalPourPool.pressingPool = pool;

// Fluid compute : libère les connexions inactives avant la mise en veille de l'instance
if (process.env.VERCEL) attachDatabasePool(pool);

export const db = drizzle({ client: pool, schema, casing: "snake_case" });
export type Db = typeof db;
