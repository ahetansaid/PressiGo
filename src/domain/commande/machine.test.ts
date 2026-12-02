import { describe, expect, it } from "vitest";
import { appliquer, ETAPES, type Acteur, type EtatCommande } from "./machine";

const P1 = "pressing-1";
const rodrigue: Acteur = { id: "u-rodrigue", role: "partenaire", pressingId: P1 };
const koffi: Acteur = { id: "u-koffi", role: "partenaire", pressingId: P1 };
const chantal: Acteur = { id: "u-chantal", role: "blanchisseur", pressingId: P1 };
const gisele: Acteur = { id: "u-gisele", role: "gestionnaire", pressingId: P1 };
const admin: Acteur = { id: "u-admin", role: "admin", pressingId: P1 };
const intrus: Acteur = { id: "u-x", role: "blanchisseur", pressingId: "pressing-2" };

const pieces = ["p1", "p2", "p3"];
const base: EtatCommande = { id: "c1", pressingId: P1, partenaireId: rodrigue.id, statut: "transmise", etape: null };

function ok<T extends { ok: boolean }>(r: T): Extract<T, { ok: true }> {
  if (!r.ok) throw new Error(`refus inattendu : ${JSON.stringify(r)}`);
  return r as Extract<T, { ok: true }>;
}

describe("circuit complet", () => {
  it("transmise → 5 étapes → prête → remise partenaire → clôturée", () => {
    let e = ok(appliquer(base, { type: "receptionner", piecesAttendues: pieces, verdicts: { p1: "conforme", p2: "conforme", p3: "ecart" } }, chantal));
    expect(e.etat).toMatchObject({ statut: "en_traitement", etape: "etiquetage" });
    expect(e.evenement.ecarts).toBe(1);

    let etat = e.etat;
    for (const etape of ETAPES) {
      e = ok(appliquer(etat, { type: "valider_etape", etape }, chantal));
      etat = e.etat;
    }
    expect(etat).toMatchObject({ statut: "prete", etape: null });

    etat = ok(appliquer(etat, { type: "recuperer", piecesAttendues: pieces, piecesVerifiees: pieces }, rodrigue)).etat;
    expect(etat.statut).toBe("remise_partenaire");

    const fin = ok(appliquer(etat, { type: "remettre_client" }, rodrigue));
    expect(fin.etat.statut).toBe("cloturee");
    expect(fin.evenement).toMatchObject({ auteurId: rodrigue.id, deStatut: "remise_partenaire", versStatut: "cloturee" });
  });
});

describe("contrôle d'accès (cas négatifs)", () => {
  it("refuse un acteur d'un autre pressing, même avec le bon rôle", () => {
    const r = appliquer(base, { type: "receptionner", piecesAttendues: pieces, verdicts: { p1: "conforme", p2: "conforme", p3: "conforme" } }, intrus);
    expect(r).toMatchObject({ ok: false, code: "autre_pressing" });
  });
  it("refuse qu'un partenaire récupère la commande d'un autre partenaire (IDOR)", () => {
    const prete: EtatCommande = { ...base, statut: "prete" };
    const r = appliquer(prete, { type: "recuperer", piecesAttendues: pieces, piecesVerifiees: pieces }, koffi);
    expect(r).toMatchObject({ ok: false, code: "pas_votre_commande" });
  });
  it("refuse qu'un partenaire valide une étape d'atelier", () => {
    const r = appliquer({ ...base, statut: "en_traitement", etape: "lavage" }, { type: "valider_etape", etape: "lavage" }, rodrigue);
    expect(r).toMatchObject({ ok: false, code: "role_non_autorise" });
  });
  it("refuse que le gestionnaire ou l'admin opèrent l'atelier", () => {
    const enCours: EtatCommande = { ...base, statut: "en_traitement", etape: "tri" };
    expect(appliquer(enCours, { type: "valider_etape", etape: "tri" }, gisele)).toMatchObject({ ok: false, code: "role_non_autorise" });
    expect(appliquer(enCours, { type: "valider_etape", etape: "tri" }, admin)).toMatchObject({ ok: false, code: "role_non_autorise" });
  });
});

describe("règles du circuit", () => {
  it("refuse de sauter une étape", () => {
    const r = appliquer({ ...base, statut: "en_traitement", etape: "lavage" }, { type: "valider_etape", etape: "repassage" }, chantal);
    expect(r).toMatchObject({ ok: false, code: "etape_incorrecte" });
  });
  it("refuse une réception si une pièce n'a pas de verdict", () => {
    const r = appliquer(base, { type: "receptionner", piecesAttendues: pieces, verdicts: { p1: "conforme", p2: "conforme" } }, chantal);
    expect(r).toMatchObject({ ok: false, code: "verification_incomplete" });
  });
  it("refuse une réception sans aucune pièce attendue", () => {
    const r = appliquer(base, { type: "receptionner", piecesAttendues: [], verdicts: {} }, chantal);
    expect(r).toMatchObject({ ok: false, code: "verification_incomplete" });
  });
  it("refuse une récupération incomplète", () => {
    const r = appliquer({ ...base, statut: "prete" }, { type: "recuperer", piecesAttendues: pieces, piecesVerifiees: ["p1"] }, rodrigue);
    expect(r).toMatchObject({ ok: false, code: "verification_incomplete" });
  });
  it("n'autorise le report qu'à l'étiquetage, avec un motif", () => {
    const etiq: EtatCommande = { ...base, statut: "en_traitement", etape: "etiquetage" };
    expect(appliquer(etiq, { type: "reporter", motif: "  " }, chantal)).toMatchObject({ ok: false, code: "motif_obligatoire" });
    expect(ok(appliquer(etiq, { type: "reporter", motif: "Machine en panne" }, chantal)).etat.etape).toBe("etiquetage");
    expect(appliquer({ ...etiq, etape: "tri" }, { type: "reporter", motif: "x" }, chantal)).toMatchObject({ ok: false, code: "statut_incompatible" });
  });
  it("n'autorise l'annulation qu'avant le dépôt", () => {
    expect(ok(appliquer(base, { type: "annuler", motif: "Client injoignable" }, rodrigue)).etat.statut).toBe("annulee");
    expect(appliquer({ ...base, statut: "en_traitement", etape: "lavage" }, { type: "annuler", motif: "x" }, admin)).toMatchObject({ ok: false, code: "statut_incompatible" });
  });
  it("ne permet aucune action sur une commande clôturée", () => {
    const close: EtatCommande = { ...base, statut: "cloturee" };
    expect(appliquer(close, { type: "remettre_client" }, rodrigue)).toMatchObject({ ok: false, code: "statut_incompatible" });
  });
  it("donne un message lisible, jamais un code brut", () => {
    const r = appliquer(base, { type: "remettre_client" }, rodrigue);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.message).toMatch(/^[A-ZÀ-Ü].+\.$/);
  });
});
