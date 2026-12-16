/**
 * Stockage privé des fichiers (photos d'incident), HORS de `public/` : rien n'y est servi
 * directement. La lecture passe par une route qui vérifie la session et l'appartenance.
 *
 * Les clés sont construites par le serveur (jamais par le navigateur) et revérifiées ici
 * contre un motif strict, puis le chemin résolu est contrôlé : aucune traversée (`../`) possible.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { get, put } from "@vercel/blob";

export interface Stockage {
  ecrire(cle: string, octets: Uint8Array): Promise<void>;
  lire(cle: string): Promise<Uint8Array | null>;
}

const MOTIF_CLE = /^incidents\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.(jpg|png|webp)$/;

export function cleValide(cle: string): boolean {
  return MOTIF_CLE.test(cle);
}

export function stockageDisque(racine: string): Stockage {
  const base = path.resolve(racine);
  const chemin = (cle: string) => {
    if (!cleValide(cle)) throw new Error("clé de stockage invalide");
    const p = path.resolve(base, cle);
    if (!p.startsWith(base + path.sep)) throw new Error("clé de stockage hors du dossier privé");
    return p;
  };
  return {
    async ecrire(cle, octets) {
      const p = chemin(cle);
      await mkdir(path.dirname(p), { recursive: true });
      // "wx" : jamais d'écrasement d'un fichier existant
      await writeFile(p, octets, { flag: "wx" });
    },
    async lire(cle) {
      try {
        return new Uint8Array(await readFile(chemin(cle)));
      } catch {
        return null;
      }
    },
  };
}

const TYPES = { jpg: "image/jpeg", png: "image/png", webp: "image/webp" } as const;

/**
 * Vercel Blob en accès PRIVÉ : un fichier n'a pas d'URL publique, chaque lecture est authentifiée
 * par le jeton du serveur (BLOB_READ_WRITE_TOKEN). Le navigateur ne voit jamais le stockage :
 * il passe par /api/photos/incidents/[id], qui vérifie la session et l'appartenance.
 */
export function stockageBlob(): Stockage {
  const verifier = (cle: string) => {
    if (!cleValide(cle)) throw new Error("clé de stockage invalide");
    return cle;
  };
  return {
    async ecrire(cle, octets) {
      const c = verifier(cle);
      const ext = c.slice(c.lastIndexOf(".") + 1) as keyof typeof TYPES;
      await put(c, Buffer.from(octets), {
        access: "private",
        addRandomSuffix: false,
        allowOverwrite: false, // jamais d'écrasement
        contentType: TYPES[ext],
      });
    },
    async lire(cle) {
      const r = await get(verifier(cle), { access: "private" });
      if (!r || r.statusCode !== 200) return null;
      return new Uint8Array(await new Response(r.stream).arrayBuffer());
    },
  };
}

/**
 * - jeton Blob présent (Vercel, ou en local pour tester) : Vercel Blob privé ;
 * - sinon le dossier privé `STOCKAGE_PRIVE`, ou `./stockage` (ignoré par git).
 * Sur Vercel, le disque est éphémère : sans jeton, on refuse plutôt que de perdre des photos.
 */
export function stockageParDefaut(env: Readonly<Record<string, string | undefined>> = process.env): Stockage {
  if (env.BLOB_READ_WRITE_TOKEN) return stockageBlob();
  if (env.VERCEL) throw new Error("Stockage des photos non configuré : reliez un store Vercel Blob au projet (BLOB_READ_WRITE_TOKEN).");
  return stockageDisque(env.STOCKAGE_PRIVE || path.join(process.cwd(), "stockage"));
}
