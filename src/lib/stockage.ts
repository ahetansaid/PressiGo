/**
 * Stockage privé des fichiers (photos d'incident), HORS de `public/` : rien n'y est servi
 * directement. La lecture passe par une route qui vérifie la session et l'appartenance.
 *
 * Les clés sont construites par le serveur (jamais par le navigateur) et revérifiées ici
 * contre un motif strict, puis le chemin résolu est contrôlé : aucune traversée (`../`) possible.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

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

/** Dossier privé de l'application : `STOCKAGE_PRIVE`, sinon `./stockage` (ignoré par git). */
export function stockageParDefaut(): Stockage {
  return stockageDisque(process.env.STOCKAGE_PRIVE || path.join(process.cwd(), "stockage"));
}
