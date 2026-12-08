import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { cleValide, stockageDisque } from "./stockage";

const U = "11111111-1111-4111-8111-111111111111";
const V = "22222222-2222-4222-8222-222222222222";

describe("stockage privé sur disque", () => {
  let racine: string;
  beforeAll(async () => {
    racine = await mkdtemp(path.join(tmpdir(), "pressigo-stockage-"));
  });
  afterAll(async () => {
    await rm(racine, { recursive: true, force: true });
  });

  it("n'accepte que des clés construites par le serveur", () => {
    expect(cleValide(`incidents/${U}/${V}.jpg`)).toBe(true);
    for (const cle of [
      `incidents/${U}/../../etc/passwd`,
      `incidents/${U}/${V}.svg`,
      `incidents/${U}/${V}.html`,
      `../incidents/${U}/${V}.jpg`,
      `incidents\\${U}\\${V}.jpg`,
      `/incidents/${U}/${V}.jpg`,
      `incidents/${U}/${V}.jpg/../x.jpg`,
      "",
    ]) {
      expect(cleValide(cle), cle).toBe(false);
    }
  });

  it("écrit, relit, et refuse d'écraser un fichier existant", async () => {
    const s = stockageDisque(racine);
    const cle = `incidents/${U}/${V}.jpg`;
    await s.ecrire(cle, new Uint8Array([1, 2, 3]));
    expect(await s.lire(cle)).toEqual(new Uint8Array([1, 2, 3]));
    await expect(s.ecrire(cle, new Uint8Array([9]))).rejects.toThrow();
    expect(await s.lire(cle)).toEqual(new Uint8Array([1, 2, 3]));
    expect(await readdir(path.join(racine, "incidents", U))).toEqual([`${V}.jpg`]);
  });

  it("refuse une clé invalide à l'écriture comme à la lecture", async () => {
    const s = stockageDisque(racine);
    await expect(s.ecrire("../evasion.jpg", new Uint8Array([1]))).rejects.toThrow("clé de stockage invalide");
    expect(await s.lire(`incidents/${U}/../../../evasion.jpg`)).toBeNull();
    expect(await s.lire(`incidents/${U}/${"3".repeat(36)}.jpg`)).toBeNull();
  });
});
