import { describe, expect, it } from "vitest";
import { formaterEtiquette, formaterNumero, preparerClient, preparerCommande, saisieCommandeSchema, type ArticleCatalogue } from "./prise";
import { joursDeRetard, ajouterJours } from "../dates";

const CHEMISE = "11111111-1111-4111-8111-111111111111";
const BOUBOU = "22222222-2222-4222-8222-222222222222";
const RETIRE = "33333333-3333-4333-8333-333333333333";
const CLIENT = "44444444-4444-4444-8444-444444444444";

const CATALOGUE: ArticleCatalogue[] = [
  { id: CHEMISE, code: "CHEMISE", nom: "Chemise", prixClient: 500, prixPressing: 350, actif: true },
  { id: BOUBOU, code: "BOUBOU", nom: "Boubou bazin", prixClient: 2500, prixPressing: 1800, actif: true },
  { id: RETIRE, code: "VIEUX", nom: "Article retiré", prixClient: 100, prixPressing: 50, actif: false },
];
const AUJ = "2026-12-07";

function saisie(extra: Record<string, unknown> = {}) {
  return saisieCommandeSchema.parse({
    clientId: CLIENT,
    articles: [
      { articleId: CHEMISE, quantite: 3 },
      { articleId: BOUBOU, quantite: 1 },
    ],
    observations: "  bouton manquant sur une chemise ",
    datePromise: "2026-12-09",
    ...extra,
  });
}

describe("numérotation et étiquettes", () => {
  it("formate numéro et étiquettes", () => {
    expect(formaterNumero(7)).toBe("CMD-0007");
    expect(formaterNumero(12345)).toBe("CMD-12345");
    expect(formaterEtiquette("CMD-0142", 3)).toBe("ET-0142-03");
  });
});

describe("preparerCommande", () => {
  it("calcule les montants à partir du catalogue et crée une étiquette par pièce", () => {
    const r = preparerCommande(saisie(), CATALOGUE, "CMD-0142", AUJ);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.commande.montants).toEqual({ client: 4000, pressing: 2850, marge: 1150, articles: 4 });
    expect(r.commande.lignes[0]).toMatchObject({ libelle: "Chemise", prixClientUnitaire: 500, prixPressingUnitaire: 350 });
    expect(r.commande.pieces.map((p) => p.etiquette)).toEqual(["ET-0142-01", "ET-0142-02", "ET-0142-03", "ET-0142-04"]);
    expect(r.commande.pieces.map((p) => p.ligneIndex)).toEqual([0, 0, 0, 1]);
    expect(r.commande.observations).toBe("bouton manquant sur une chemise");
  });

  it("ignore tout prix ou montant envoyé par le navigateur", () => {
    const s = saisieCommandeSchema.parse({
      clientId: CLIENT,
      articles: [{ articleId: CHEMISE, quantite: 2, prixClientUnitaire: 1, prixPressingUnitaire: 0 }],
      datePromise: "2026-12-09",
      montantPressing: 0,
      montantClient: 999999,
      statut: "cloturee",
    });
    expect(s).not.toHaveProperty("montantPressing");
    expect(s.articles[0]).not.toHaveProperty("prixPressingUnitaire");
    const r = preparerCommande(s, CATALOGUE, "CMD-0001", AUJ);
    expect(r.ok && r.commande.montants).toEqual({ client: 1000, pressing: 700, marge: 300, articles: 2 });
  });

  it.each([
    [{ articles: [{ articleId: RETIRE, quantite: 1 }] }, "n'est plus proposé"],
    [{ articles: [{ articleId: "55555555-5555-4555-8555-555555555555", quantite: 1 }] }, "n'est plus proposé"],
    [{ articles: [{ articleId: CHEMISE, quantite: 1 }, { articleId: CHEMISE, quantite: 2 }] }, "deux fois"],
    [{ datePromise: "2026-12-06" }, "passé"],
    [{ datePromise: ajouterJours(AUJ, 61) }, "60 prochains jours"],
    [{ datePromise: "2026-02-30" }, "date de restitution"],
  ])("refuse %j", (extra, attendu) => {
    const r = preparerCommande(saisie(extra), CATALOGUE, "CMD-0001", AUJ);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.message).toContain(attendu);
  });

  it("accepte une restitution le jour même", () => {
    expect(preparerCommande(saisie({ datePromise: AUJ }), CATALOGUE, "CMD-0001", AUJ).ok).toBe(true);
  });

  it("refuse plus de 300 pièces", () => {
    const beaucoup = saisieCommandeSchema.parse({
      clientId: CLIENT,
      articles: [
        { articleId: CHEMISE, quantite: 99 },
        { articleId: BOUBOU, quantite: 99 },
        ...Array.from({ length: 2 }, (_, i) => ({ articleId: `6666666${i}-6666-4666-8666-666666666666`, quantite: 99 })),
      ],
      datePromise: "2026-12-09",
    });
    const cat = [...CATALOGUE, ...beaucoup.articles.slice(2).map((a) => ({ ...CATALOGUE[0], id: a.articleId }))];
    const r = preparerCommande(beaucoup, cat, "CMD-0001", AUJ);
    expect(r.ok).toBe(false);
  });
});

describe("saisieCommandeSchema", () => {
  it.each([
    [{ clientId: "pas-un-uuid" }],
    [{ articles: [] }],
    [{ articles: [{ articleId: CHEMISE, quantite: 0 }] }],
    [{ articles: [{ articleId: CHEMISE, quantite: 1.5 }] }],
    [{ articles: [{ articleId: CHEMISE, quantite: 100 }] }],
    [{ datePromise: "09/12/2026" }],
  ])("rejette %j", (extra) => {
    const base = { clientId: CLIENT, articles: [{ articleId: CHEMISE, quantite: 1 }], datePromise: "2026-12-09" };
    expect(saisieCommandeSchema.safeParse({ ...base, ...extra }).success).toBe(false);
  });
});

describe("preparerClient", () => {
  it("normalise le téléphone", () => {
    expect(preparerClient({ nom: " Mme Adjovi ", telephone: "01 90 11 22 33", quartier: "" })).toEqual({
      ok: true,
      client: { nom: "Mme Adjovi", telephone: "+2290190112233", quartier: null },
    });
  });
  it("désigne le champ en erreur", () => {
    const r = preparerClient({ nom: "Mme Adjovi", telephone: "123" });
    expect(r).toMatchObject({ ok: false, champ: "telephone" });
    expect(preparerClient({ nom: "A", telephone: "0190112233" })).toMatchObject({ ok: false, champ: "nom" });
  });
});

describe("joursDeRetard", () => {
  it("compte les jours dépassés", () => {
    expect(joursDeRetard("2026-12-05", AUJ)).toBe(2);
    expect(joursDeRetard(AUJ, AUJ)).toBe(0);
    expect(joursDeRetard("2026-12-09", AUJ)).toBe(0);
  });
});
