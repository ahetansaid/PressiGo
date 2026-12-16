import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { get, put } from "@vercel/blob";
import { cleValide, stockageBlob, stockageDisque, stockageParDefaut } from "./stockage";

vi.mock("@vercel/blob", () => ({ put: vi.fn(), get: vi.fn() }));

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

describe("stockage privé Vercel Blob (SDK simulé)", () => {
  const cle = `incidents/${U}/${V}.png`;
  beforeEach(() => {
    vi.mocked(put).mockReset();
    vi.mocked(get).mockReset();
  });

  it("écrit en accès privé, sous la clé exacte, sans suffixe ni écrasement", async () => {
    await stockageBlob().ecrire(cle, new Uint8Array([1, 2, 3]));
    expect(put).toHaveBeenCalledTimes(1);
    const [chemin, corps, options] = vi.mocked(put).mock.calls[0];
    expect(chemin).toBe(cle);
    expect(new Uint8Array(corps as Buffer)).toEqual(new Uint8Array([1, 2, 3]));
    expect(options).toEqual({ access: "private", addRandomSuffix: false, allowOverwrite: false, contentType: "image/png" });
  });

  it("refuse une clé invalide AVANT tout appel au stockage", async () => {
    const s = stockageBlob();
    await expect(s.ecrire(`incidents/${U}/../../x.png`, new Uint8Array([1]))).rejects.toThrow("clé de stockage invalide");
    await expect(s.lire(`incidents/${U}/${V}.svg`)).rejects.toThrow("clé de stockage invalide");
    expect(put).not.toHaveBeenCalled();
    expect(get).not.toHaveBeenCalled();
  });

  it("relit en accès privé ; un fichier absent donne null", async () => {
    vi.mocked(get).mockResolvedValueOnce({ statusCode: 200, stream: new Response(new Uint8Array([7, 8])).body } as never);
    expect(await stockageBlob().lire(cle)).toEqual(new Uint8Array([7, 8]));
    expect(get).toHaveBeenCalledWith(cle, { access: "private" });
    vi.mocked(get).mockResolvedValueOnce(null);
    expect(await stockageBlob().lire(cle)).toBeNull();
  });

  it("choisit Blob avec un jeton, refuse le disque éphémère de Vercel, garde le disque en local", async () => {
    vi.mocked(get).mockResolvedValue(null);
    await stockageParDefaut({ BLOB_READ_WRITE_TOKEN: "jeton-de-test" }).lire(cle);
    expect(get).toHaveBeenCalled();
    expect(() => stockageParDefaut({ VERCEL: "1" })).toThrow(/Vercel Blob/);
    vi.mocked(get).mockClear();
    expect(await stockageParDefaut({ STOCKAGE_PRIVE: path.join(tmpdir(), "pressigo-absent") }).lire(cle)).toBeNull();
    expect(get).not.toHaveBeenCalled();
  });
});
