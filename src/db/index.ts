import "server-only";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL manquante : copiez .env.example vers .env");

// Une seule pool par processus, y compris pendant le rechargement à chaud en développement.
const globalPourPool = globalThis as unknown as { pressingPool?: Pool };
const pool = globalPourPool.pressingPool ?? new Pool({ connectionString: url, max: 10 });
if (process.env.NODE_ENV !== "production") globalPourPool.pressingPool = pool;

export const db = drizzle({ client: pool, schema, casing: "snake_case" });
export type Db = typeof db;
