import { describe, expect, it } from "vitest";
import { debutJourLocal, estJourValide, joursEntre } from "./dates";
import { lirePeriode, periodesRapides, saisieDepenseSchema } from "./finances";
import { TRANSITIONS_INCIDENT, traitementIncidentSchema } from "./incident";

describe("dates", () => {
  it("reconnaît les jours qui existent", () => {
    expect(estJourValide("2026-12-31")).toBe(true);
    expect(estJourValide("2028-02-29")).toBe(true);
    for (const j of ["2026-02-30", "2026-13-01", "26-12-01", "2026-12-1", "", "2026-12-01T00:00"]) expect(estJourValide(j), j).toBe(false);
  });

  it("place minuit à l'heure du Bénin (UTC+1)", () => {
    expect(debutJourLocal("2026-12-01").toISOString()).toBe("2026-11-30T23:00:00.000Z");
    expect(joursEntre("2026-12-01", "2026-12-31")).toBe(30);
    expect(joursEntre("2026-12-31", "2026-12-01")).toBe(-30);
  });
});

describe("périodes", () => {
  const AUJ = "2026-12-23";

  it("prend le mois en cours par défaut", () => {
    expect(lirePeriode(undefined, undefined, AUJ)).toEqual({ periode: { du: "2026-12-01", au: AUJ }, erreur: null });
  });

  it("accepte une période valide", () => {
    expect(lirePeriode("2026-11-01", "2026-11-30", AUJ)).toEqual({ periode: { du: "2026-11-01", au: "2026-11-30" }, erreur: null });
  });

  it("revient au mois en cours, avec une explication, sur une période invalide", () => {
    for (const [du, au] of [
      ["2026-12-10", "2026-12-01"],
      ["2026-02-30", "2026-03-01"],
      ["hier", AUJ],
      [["2026-12-01"], AUJ],
      ["2025-01-01", "2026-12-01"],
    ]) {
      const r = lirePeriode(du, au, AUJ);
      expect(r.periode, String(du)).toEqual({ du: "2026-12-01", au: AUJ });
      expect(r.erreur).toBeTruthy();
    }
  });

  it("propose le mois en cours, le mois dernier et 30 jours", () => {
    expect(periodesRapides("2026-01-15").map((p) => p.periode)).toEqual([
      { du: "2026-01-01", au: "2026-01-15" },
      { du: "2025-12-01", au: "2025-12-31" },
      { du: "2025-12-17", au: "2026-01-15" },
    ]);
  });
});

describe("saisie de dépense", () => {
  it("nettoie le libellé et lit le montant", () => {
    const r = saisieDepenseSchema("2026-12-23").parse({ categorie: "consommables", libelle: "  Housses ", montant: "1.500 F", dateDepense: "2026-12-20" });
    expect(r).toEqual({ categorie: "consommables", libelle: "Housses", montant: 1500, dateDepense: "2026-12-20" });
  });
});

describe("traitement d'un incident", () => {
  it("n'autorise que les transitions prévues ; résolu et indemnisé sont définitifs", () => {
    expect(TRANSITIONS_INCIDENT.declare).toContain("indemnise");
    expect(TRANSITIONS_INCIDENT.en_traitement).not.toContain("declare");
    expect(TRANSITIONS_INCIDENT.resolu).toEqual([]);
    expect(TRANSITIONS_INCIDENT.indemnise).toEqual([]);
  });

  it("exige une note pour clore et un montant pour indemniser", () => {
    expect(traitementIncidentSchema.safeParse({ statut: "en_traitement" }).success).toBe(true);
    expect(traitementIncidentSchema.safeParse({ statut: "resolu", note: "ok" }).success).toBe(false);
    expect(traitementIncidentSchema.safeParse({ statut: "resolu", note: "Article nettoyé à nouveau" }).success).toBe(true);
    expect(traitementIncidentSchema.safeParse({ statut: "indemnise", note: "Remboursé" }).success).toBe(false);
    expect(traitementIncidentSchema.parse({ statut: "indemnise", note: "Remboursé", montant: "2 500" })).toEqual({
      statut: "indemnise",
      note: "Remboursé",
      montant: 2500,
    });
    expect(traitementIncidentSchema.safeParse({ statut: "declare" }).success).toBe(false);
  });
});
