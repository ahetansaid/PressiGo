import { describe, expect, it } from "vitest";
import { estRole, ESPACE_PAR_ROLE, peutOuvrir } from "./roles";
import { formaterTelephone, normaliserTelephone } from "./telephone";

describe("normaliserTelephone", () => {
  it.each([
    ["01 97 45 12 30", "+2290197451230"],
    ["0197451230", "+2290197451230"],
    ["+229 01 97 45 12 30", "+2290197451230"],
    ["00229-01-97-45-12-30", "+2290197451230"],
    ["(01) 97.45.12.30", "+2290197451230"],
    ["+33 6 12 34 56 78", "+33612345678"],
  ])("« %s » → %s", (saisie, attendu) => {
    expect(normaliserTelephone(saisie)).toEqual({ ok: true, e164: attendu });
  });

  it.each(["", "97451230", "02 97 45 12 30", "+229 97 45 12 30", "01 97 45 12 3a", "+12"])("refuse « %s » avec un message clair", (saisie) => {
    const r = normaliserTelephone(saisie);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.message).toContain("01 97 45 12 30");
  });

  it("affiche un numéro béninois par paires", () => {
    expect(formaterTelephone("+2290197451230")).toBe("01 97 45 12 30");
    expect(formaterTelephone("+33612345678")).toBe("+33612345678");
  });
});

describe("espaces par rôle", () => {
  it("ouvre à chacun son espace et ses sous-pages", () => {
    expect(peutOuvrir("partenaire", "/partenaire")).toBe(true);
    expect(peutOuvrir("partenaire", "/partenaire/commandes/12")).toBe(true);
    expect(peutOuvrir("blanchisseur", "/atelier")).toBe(true);
  });
  it("ferme les espaces des autres profils (cas négatifs)", () => {
    expect(peutOuvrir("partenaire", "/atelier")).toBe(false);
    expect(peutOuvrir("partenaire", "/gestion")).toBe(false);
    expect(peutOuvrir("blanchisseur", "/admin")).toBe(false);
    expect(peutOuvrir("gestionnaire", "/admin")).toBe(false);
    // un préfixe trompeur ne suffit pas
    expect(peutOuvrir("partenaire", "/partenaire-pirate")).toBe(false);
  });
  it("reconnaît seulement les rôles connus", () => {
    expect(Object.keys(ESPACE_PAR_ROLE).every(estRole)).toBe(true);
    expect(estRole("superadmin")).toBe(false);
    expect(estRole(undefined)).toBe(false);
  });
});
