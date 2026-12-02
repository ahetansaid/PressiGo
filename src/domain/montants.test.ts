import { describe, expect, it } from "vitest";
import { calculerMontants, formaterFCFA, soldePartenaire, statutReglement } from "./montants";

describe("calculerMontants", () => {
  // même exemple que le prototype : 3 chemises, 2 pantalons, 1 boubou, 1 drap
  const lignes = [
    { quantite: 3, prixClientUnitaire: 500, prixPressingUnitaire: 350 },
    { quantite: 2, prixClientUnitaire: 700, prixPressingUnitaire: 500 },
    { quantite: 1, prixClientUnitaire: 2500, prixPressingUnitaire: 1800 },
    { quantite: 1, prixClientUnitaire: 1000, prixPressingUnitaire: 700 },
  ];
  it("calcule client, pressing, marge et nombre d'articles", () => {
    expect(calculerMontants(lignes)).toEqual({ client: 6400, pressing: 4550, marge: 1850, articles: 7 });
  });
  it("applique l'ajustement au seul montant client", () => {
    const m = calculerMontants(lignes, -400);
    expect(m.client).toBe(6000);
    expect(m.pressing).toBe(4550);
    expect(m.marge).toBe(1450);
  });
  it("ne descend jamais sous zéro côté client", () => {
    expect(calculerMontants(lignes, -100000).client).toBe(0);
  });
  it("refuse quantités ou prix négatifs ou décimaux", () => {
    expect(() => calculerMontants([{ quantite: -1, prixClientUnitaire: 500, prixPressingUnitaire: 350 }])).toThrow(RangeError);
    expect(() => calculerMontants([{ quantite: 1, prixClientUnitaire: 500.5, prixPressingUnitaire: 350 }])).toThrow(RangeError);
  });
});

describe("règlement et solde", () => {
  it("statut de règlement", () => {
    expect(statutReglement(4550, 0)).toBe("non_paye");
    expect(statutReglement(4550, 2000)).toBe("partiel");
    expect(statutReglement(4550, 4550)).toBe("paye");
    expect(statutReglement(0, 0)).toBe("paye");
  });
  it("solde partenaire", () => {
    expect(soldePartenaire(186500, 148000)).toBe(38500);
  });
  it("formatage FCFA avec espaces normales", () => {
    expect(formaterFCFA(412500)).toBe("412 500 F");
  });
});
