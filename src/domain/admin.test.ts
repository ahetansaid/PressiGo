import { describe, expect, it } from "vitest";
import {
  articleSchema,
  changementMotDePasseSchema,
  estFamilleJournal,
  genererMotDePasseProvisoire,
  libelleAction,
  modificationCompteSchema,
  nouveauCompteSchema,
  reglagesSchema,
} from "./admin";

const premierMessage = (r: { success: boolean; error?: { issues: { message: string; path: PropertyKey[] }[] } }) => r.error?.issues[0];

describe("genererMotDePasseProvisoire", () => {
  it("donne 3 groupes de 4 caractères sans caractère ambigu", () => {
    for (let i = 0; i < 200; i++) {
      const m = genererMotDePasseProvisoire();
      expect(m).toMatch(/^[a-zA-Z2-9]{4}-[a-zA-Z2-9]{4}-[a-zA-Z2-9]{4}$/);
      expect(m).not.toMatch(/[01lIoO]/);
    }
  });

  it("ne se répète pas", () => {
    const tirages = new Set(Array.from({ length: 500 }, genererMotDePasseProvisoire));
    expect(tirages.size).toBe(500);
  });

  it("couvre tout l'alphabet sans biais grossier", () => {
    const compte = new Map<string, number>();
    for (let i = 0; i < 2000; i++) for (const c of genererMotDePasseProvisoire().replaceAll("-", "")) compte.set(c, (compte.get(c) ?? 0) + 1);
    expect(compte.size).toBe(55);
    const valeurs = [...compte.values()];
    // 24 000 tirages / 55 ≈ 436 par caractère
    expect(Math.min(...valeurs)).toBeGreaterThan(300);
    expect(Math.max(...valeurs)).toBeLessThan(580);
  });
});

describe("nouveauCompteSchema", () => {
  it("normalise le téléphone et vide la zone absente", () => {
    const r = nouveauCompteSchema.safeParse({ nom: "  Awa Kpadé ", telephone: "01 97 45 12 30", role: "partenaire", zone: "" });
    expect(r.success).toBe(true);
    expect(r.data).toMatchObject({ nom: "Awa Kpadé", role: "partenaire", zone: null });
    expect(r.data?.telephone).toMatch(/^\+229\d{10}$/);
  });

  it("refuse un rôle hors liste", () => {
    const r = nouveauCompteSchema.safeParse({ nom: "Awa Kpadé", telephone: "01 97 45 12 30", role: "superadmin" });
    expect(premierMessage(r)?.path).toEqual(["role"]);
    expect(premierMessage(r)?.message).toBe("Choisissez le profil de la personne.");
  });

  it("refuse un nom trop court et un téléphone invalide", () => {
    expect(premierMessage(nouveauCompteSchema.safeParse({ nom: "A", telephone: "01 97 45 12 30", role: "admin" }))?.path).toEqual(["nom"]);
    expect(premierMessage(nouveauCompteSchema.safeParse({ nom: "Awa", telephone: "123", role: "admin" }))?.path).toEqual(["telephone"]);
  });

  it("la modification ignore un rôle envoyé en trop", () => {
    const r = modificationCompteSchema.safeParse({ nom: "Awa Kpadé", telephone: "01 97 45 12 30", role: "admin" });
    expect(r.success).toBe(true);
    expect(r.data).not.toHaveProperty("role");
  });
});

describe("changementMotDePasseSchema", () => {
  const ok = { actuel: "ancien-mdp", nouveau: "une phrase longue", confirmation: "une phrase longue" };
  it("accepte une saisie cohérente", () => expect(changementMotDePasseSchema.safeParse(ok).success).toBe(true));
  it("exige 10 caractères", () => expect(premierMessage(changementMotDePasseSchema.safeParse({ ...ok, nouveau: "court", confirmation: "court" }))?.path).toEqual(["nouveau"]));
  it("refuse le même mot de passe", () =>
    expect(premierMessage(changementMotDePasseSchema.safeParse({ actuel: ok.nouveau, nouveau: ok.nouveau, confirmation: ok.nouveau }))?.path).toEqual(["nouveau"]));
  it("exige la confirmation identique", () => expect(premierMessage(changementMotDePasseSchema.safeParse({ ...ok, confirmation: "autre chose" }))?.path).toEqual(["confirmation"]));
  it("plafonne à 128 caractères", () => {
    const long = "x".repeat(129);
    expect(premierMessage(changementMotDePasseSchema.safeParse({ ...ok, nouveau: long, confirmation: long }))?.path).toEqual(["nouveau"]);
  });
});

describe("articleSchema", () => {
  it("met le code en majuscules et remplace les espaces", () => {
    const r = articleSchema.safeParse({ code: " costume 2p ", nom: "Costume deux pièces", prixClient: "2 500", prixPressing: "1800" });
    expect(r.success).toBe(true);
    expect(r.data).toMatchObject({ code: "COSTUME_2P", prixClient: 2500, prixPressing: 1800 });
  });

  it("refuse un code accentué", () => {
    expect(premierMessage(articleSchema.safeParse({ code: "ÉTÉ", nom: "Robe d'été", prixClient: "500", prixPressing: "300" }))?.path).toEqual(["code"]);
  });

  it("refuse un prix pressing supérieur au prix client, accepte l'égalité", () => {
    const base = { code: "X1", nom: "Article" };
    expect(premierMessage(articleSchema.safeParse({ ...base, prixClient: "500", prixPressing: "501" }))?.path).toEqual(["prixPressing"]);
    expect(articleSchema.safeParse({ ...base, prixClient: "500", prixPressing: "500" }).success).toBe(true);
  });

  it("plafonne les prix", () => {
    expect(articleSchema.safeParse({ code: "X1", nom: "Article", prixClient: "1000001", prixPressing: "1" }).success).toBe(false);
  });
});

describe("reglagesSchema", () => {
  const base = { nom: "Pressing Étoile", telephone: "", adresse: "", seuilSoldePartenaire: "50000", delaiEtapeBloqueeHeures: "24", delaiStandardHeures: "48" };
  it("accepte des réglages valides, téléphone et adresse facultatifs", () => {
    const r = reglagesSchema.safeParse(base);
    expect(r.success).toBe(true);
    expect(r.data).toMatchObject({ telephone: null, adresse: null, seuilSoldePartenaire: 50000, delaiEtapeBloqueeHeures: 24, delaiStandardHeures: 48 });
  });
  it.each([
    ["0", "d'au moins 1 heure"],
    ["721", "720 heures"],
    ["24h", "en chiffres"],
  ])("refuse le délai %s", (v, extrait) => {
    const e = premierMessage(reglagesSchema.safeParse({ ...base, delaiStandardHeures: v }));
    expect(e?.path).toEqual(["delaiStandardHeures"]);
    expect(e?.message).toContain(extrait);
  });
});

describe("journal", () => {
  it("ne reconnaît que les familles connues, sans passer par le prototype", () => {
    expect(estFamilleJournal("compte")).toBe(true);
    expect(estFamilleJournal("toString")).toBe(false);
    expect(estFamilleJournal("%")).toBe(false);
    expect(estFamilleJournal(undefined)).toBe(false);
  });
  it("traduit les actions connues et garde les autres telles quelles", () => {
    expect(libelleAction("paiement.confirmer")).toBe("Paiement confirmé");
    expect(libelleAction("inconnue.action")).toBe("inconnue.action");
  });
});
