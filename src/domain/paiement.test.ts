import { describe, expect, it } from "vitest";
import { affecterPaiement, motifRejetSchema, saisiePaiementSchema, situationSolde } from "./paiement";

describe("saisie d'un paiement", () => {
  const ok = (montant: string) => saisiePaiementSchema.safeParse({ montant, mode: "especes" });

  it("accepte les écritures courantes d'un montant", () => {
    for (const [saisie, attendu] of [
      ["15000", 15000],
      ["15 000", 15000],
      ["15 000", 15000],
      ["15.000", 15000],
      ["15 000 F", 15000],
      ["15000fcfa", 15000],
    ] as const) {
      const r = ok(saisie);
      expect(r.success && r.data.montant, saisie).toBe(attendu);
    }
  });

  it("refuse vide, zéro, négatif, décimales, lettres et montants absurdes, avec un message clair", () => {
    const msg = (s: string) => {
      const r = ok(s);
      return r.success ? null : r.error.issues[0].message;
    };
    expect(msg("")).toBe("Indiquez le montant versé, en francs.");
    expect(msg("0")).toBe("Le montant doit être supérieur à zéro.");
    expect(msg("-500")).toMatch(/en chiffres/);
    expect(msg("12,5")).toMatch(/en chiffres/);
    expect(msg("dix mille")).toMatch(/en chiffres/);
    expect(msg("99999999")).toMatch(/nombre de zéros/);
  });

  it("exige un moyen connu, garde une référence facultative et ignore les champs injectés", () => {
    expect(saisiePaiementSchema.safeParse({ montant: "500", mode: "cheque" }).success).toBe(false);
    const r = saisiePaiementSchema.parse({ montant: "500", mode: "mobile_money", reference: "  MP2412.7781  ", statut: "confirme", partenaireId: "x" });
    expect(r).toEqual({ montant: 500, mode: "mobile_money", reference: "MP2412.7781" });
    expect(saisiePaiementSchema.parse({ montant: "500", mode: "especes", reference: "   " }).reference).toBeNull();
    expect(saisiePaiementSchema.parse({ montant: "500", mode: "especes" }).reference).toBeNull();
  });

  it("le refus d'un paiement exige un motif", () => {
    expect(motifRejetSchema.safeParse(" ").success).toBe(false);
    expect(motifRejetSchema.parse("  Aucun dépôt reçu ce jour  ")).toBe("Aucun dépôt reçu ce jour");
  });
});

describe("affectation aux commandes", () => {
  const c = (id: string, du: number, dejaAffecte = 0) => ({ id, du, dejaAffecte });

  it("paie les plus anciennes d'abord, partiellement la dernière", () => {
    expect(affecterPaiement(5000, [c("a", 2000), c("b", 2500), c("c", 3000)])).toEqual({
      affectations: [
        { commandeId: "a", montant: 2000 },
        { commandeId: "b", montant: 2500 },
        { commandeId: "c", montant: 500 },
      ],
      avance: 0,
    });
  });

  it("saute ce qui est déjà réglé et complète ce qui l'est en partie", () => {
    expect(affecterPaiement(1000, [c("a", 2000, 2000), c("b", 2500, 2000), c("c", 3000)]).affectations).toEqual([
      { commandeId: "b", montant: 500 },
      { commandeId: "c", montant: 500 },
    ]);
  });

  it("garde l'excédent en avance, y compris sans aucune commande due", () => {
    expect(affecterPaiement(10000, [c("a", 2000)])).toEqual({ affectations: [{ commandeId: "a", montant: 2000 }], avance: 8000 });
    expect(affecterPaiement(3000, [])).toEqual({ affectations: [], avance: 3000 });
  });

  it("la somme affectée plus l'avance vaut toujours le montant", () => {
    for (const m of [1, 499, 2000, 7499, 7500, 7501, 100000]) {
      const r = affecterPaiement(m, [c("a", 2000), c("b", 3000, 500), c("c", 3000)]);
      expect(r.affectations.reduce((s, a) => s + a.montant, 0) + r.avance).toBe(m);
    }
  });

  it("refuse un montant non entier ou nul", () => {
    expect(() => affecterPaiement(0, [])).toThrow(RangeError);
    expect(() => affecterPaiement(12.5, [])).toThrow(RangeError);
  });
});

describe("situation du solde", () => {
  it("à jour, sous le seuil, au-dessus", () => {
    expect(situationSolde(0, 100000)).toBe("a_jour");
    expect(situationSolde(-5000, 100000)).toBe("a_jour");
    expect(situationSolde(100000, 100000)).toBe("sous_seuil");
    expect(situationSolde(100001, 100000)).toBe("au_dessus");
  });
});
