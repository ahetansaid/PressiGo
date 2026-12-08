import { describe, expect, it } from "vitest";
import { formaterNumeroIncident, reconnaitrePhoto, saisieIncidentSchema, TAILLE_MAX_PHOTO, verifierPhoto } from "./incident";

const UUID = "11111111-1111-4111-8111-111111111111";
const octets = (debut: number[], taille = 64) => {
  const o = new Uint8Array(taille);
  o.set(debut);
  return o;
};
const texte = (s: string) => new TextEncoder().encode(s.padEnd(64, " "));

describe("numérotation des incidents", () => {
  it("formate sur 3 chiffres", () => {
    expect(formaterNumeroIncident(7)).toBe("INC-007");
    expect(formaterNumeroIncident(1234)).toBe("INC-1234");
  });
  it.each([0, -1, 1.5])("refuse %s", (n) => expect(() => formaterNumeroIncident(n)).toThrow());
});

describe("saisie d'un incident", () => {
  const base = { commandeId: UUID, type: "tache", description: "Auréole après lavage" };

  it("accepte une saisie complète ; pièce vide = toute la commande", () => {
    const r = saisieIncidentSchema.parse({ ...base, pieceId: "" });
    expect(r.pieceId).toBeNull();
    expect(saisieIncidentSchema.parse({ ...base, pieceId: UUID }).pieceId).toBe(UUID);
  });

  it("ne garde aucun champ en trop (statut, numéro, déclarant…)", () => {
    const r = saisieIncidentSchema.parse({ ...base, statut: "resolu", numero: "INC-999", declarePar: UUID, montantIndemnisation: 5000 });
    expect(Object.keys(r).sort()).toEqual(["commandeId", "description", "pieceId", "type"]);
  });

  it.each([
    [{ description: "   " }, "Décrivez ce que vous constatez sur l'article."],
    [{ type: "vol" }, "Choisissez le type d'incident."],
    [{ commandeId: "CMD-0001" }, "Choisissez la commande concernée."],
    [{ pieceId: "ET-0001-01" }, "Article inconnu."],
  ])("refuse %j avec un message clair", (modif, message) => {
    const r = saisieIncidentSchema.safeParse({ ...base, ...modif });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0].message).toBe(message);
  });
});

describe("photo : reconnue par son contenu", () => {
  it.each([
    ["JPEG", [0xff, 0xd8, 0xff, 0xe0], "jpg"],
    ["PNG", [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], "png"],
    ["WebP", [0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50], "webp"],
  ])("accepte %s", (_n, sig, ext) => {
    expect(reconnaitrePhoto(octets(sig))?.ext).toBe(ext);
  });

  it.each([
    ["HTML renommé", texte("<!DOCTYPE html><script>alert(1)</script>")],
    ["SVG renommé", texte('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)">')],
    ["PDF", texte("%PDF-1.7")],
    ["GIF", texte("GIF89a")],
    ["RIFF sans WEBP (WAV)", octets([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x41, 0x56, 0x45])],
    ["trop court", new Uint8Array([0xff, 0xd8, 0xff])],
  ])("refuse %s", (_n, o) => {
    const v = verifierPhoto(o);
    expect(v.ok).toBe(false);
  });

  it("refuse une photo vide ou trop lourde, avec un message clair", () => {
    expect(verifierPhoto(new Uint8Array())).toEqual({ ok: false, message: "La photo est vide. Reprenez-la." });
    const lourde = octets([0xff, 0xd8, 0xff], TAILLE_MAX_PHOTO + 1);
    expect(verifierPhoto(lourde)).toMatchObject({ ok: false, message: expect.stringContaining("3 Mo") });
    expect(verifierPhoto(octets([0xff, 0xd8, 0xff], TAILLE_MAX_PHOTO)).ok).toBe(true);
  });
});
