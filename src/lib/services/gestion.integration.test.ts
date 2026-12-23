/**
 * Espace gestion (étape 5b) sur une vraie base PostgreSQL (`<base>_test_gestion`) :
 * dépenses, situation et mouvements, suivi des incidents, alertes, rappel de solde.
 */
import "dotenv/config";
import { and, eq } from "drizzle-orm";
import type { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import * as schema from "@/db/schema";
import { ETAPES, type Acteur } from "@/domain/commande/machine";
import { ajouterJours, jourLocal } from "@/domain/dates";
import type { Stockage } from "@/lib/stockage";
import { alertesDuPressing } from "./alertes";
import type { BaseDeDonnees } from "./base";
import { creerBaseDeTest, creerPersonne } from "./base-de-test";
import { creerClient, creerCommande, transitionner } from "./commandes";
import { depensesDeLaPeriode, enregistrerDepense, mouvementsDeLaPeriode, situationFinanciere } from "./finances";
import { declarerIncident, INCIDENT_INTROUVABLE, incidentsAGerer, traiterIncident } from "./incidents";
import { declarerPaiement, envoyerRappelSolde, PARTENAIRE_INTROUVABLE, traiterPaiement } from "./paiements";

const URL_APP = process.env.DATABASE_URL;
const AUJ = jourLocal();
const HEURE = 3_600_000;

const stockageMemoire: Stockage = {
  async ecrire() {},
  async lire() {
    return null;
  },
};

describe.skipIf(!URL_APP)("espace gestion (base réelle)", { timeout: 180_000 }, () => {
  let pool: Pool;
  let db: BaseDeDonnees;
  let pA: string, pB: string;
  let partA1: Acteur, partA2: Acteur, blanchA: Acteur, gestA: Acteur, partB: Acteur, gestB: Acteur;
  let chemiseA: string;
  const clients = new Map<string, string>();

  beforeAll(async () => {
    ({ db, pool } = await creerBaseDeTest(URL_APP!, "gestion"));
    [{ id: pA }, { id: pB }] = await db
      .insert(schema.pressings)
      .values([{ nom: "Pressing A", seuilSoldePartenaire: 1000, delaiEtapeBloqueeHeures: 24 }, { nom: "Pressing B" }])
      .returning({ id: schema.pressings.id });
    partA1 = await creerPersonne(db, pA, "partenaire", "21000001");
    partA2 = await creerPersonne(db, pA, "partenaire", "21000002");
    blanchA = await creerPersonne(db, pA, "blanchisseur", "21000003");
    gestA = await creerPersonne(db, pA, "gestionnaire", "21000004");
    partB = await creerPersonne(db, pB, "partenaire", "21000005");
    gestB = await creerPersonne(db, pB, "gestionnaire", "21000006");
    [{ id: chemiseA }] = await db
      .insert(schema.articlesCatalogue)
      .values({ pressingId: pA, code: "CHEMISE", nom: "Chemise", prixClient: 500, prixPressing: 350 })
      .returning({ id: schema.articlesCatalogue.id });
    for (const a of [partA1, partA2]) {
      const r = await creerClient(db, a, { nom: `Client de ${a.id.slice(0, 4)}`, telephone: `01${a.id === partA1.id ? "41111111" : "42222222"}` });
      if (!r.ok) throw new Error(r.message);
      clients.set(a.id, r.client.id);
    }
  }, 300_000);

  afterAll(async () => {
    await pool?.end();
  });

  /** Commande reçue par l'atelier (en traitement, aucune étape validée). */
  async function commandeEnTraitement(a: Acteur, quantite: number, datePromise = ajouterJours(AUJ, 2)) {
    const r = await creerCommande(db, a, { clientId: clients.get(a.id)!, articles: [{ articleId: chemiseA, quantite }], datePromise }, AUJ);
    if (!r.ok) throw new Error(r.message);
    const pieces = (await db.select({ id: schema.pieces.id }).from(schema.pieces).where(eq(schema.pieces.commandeId, r.id))).map((p) => p.id);
    const t = await transitionner(db, blanchA, r.id, { type: "receptionner", verdicts: Object.fromEntries(pieces.map((p) => [p, "conforme"])) });
    if (!t.ok) throw new Error(t.message);
    return { id: r.id, pieces };
  }

  async function commandeRecuperee(a: Acteur, quantite: number) {
    const c = await commandeEnTraitement(a, quantite);
    for (const etape of ETAPES) {
      const t = await transitionner(db, blanchA, c.id, { type: "valider_etape", etape });
      if (!t.ok) throw new Error(t.message);
    }
    const t = await transitionner(db, a, c.id, { type: "recuperer", piecesVerifiees: c.pieces });
    if (!t.ok) throw new Error(t.message);
    return c;
  }

  async function incidentSur(commandeId: string) {
    const r = await declarerIncident(db, blanchA, { commandeId, type: "tache", description: "Tache d'encre sur la manche" }, null, stockageMemoire);
    if (!r.ok) throw new Error(r.message);
    return r;
  }

  const periode = { du: ajouterJours(AUJ, -29), au: AUJ };

  /* ---------- dépenses ---------- */

  it("enregistre une dépense saisie avec espaces, la journalise et la range dans sa période", async () => {
    const r = await enregistrerDepense(db, gestA, { categorie: "consommables", libelle: "  10 kg de lessive ", montant: "12 500 F", dateDepense: AUJ }, AUJ);
    expect(r).toMatchObject({ ok: true, montant: 12500 });
    if (!r.ok) return;
    const [j] = await db.select().from(schema.journalAudit).where(and(eq(schema.journalAudit.objetId, r.id), eq(schema.journalAudit.action, "depense.enregistrer")));
    expect(j?.auteurId).toBe(gestA.id);
    const { depenses } = await depensesDeLaPeriode(db, pA, periode);
    expect(depenses.find((d) => d.id === r.id)).toMatchObject({ libelle: "10 kg de lessive", saisiPar: expect.any(String) });
  });

  it("refuse une saisie de dépense invalide en désignant le champ", async () => {
    const base = { categorie: "energie", libelle: "Facture SBEE", montant: "5000", dateDepense: AUJ };
    const cas: [Record<string, string>, string][] = [
      [{ dateDepense: ajouterJours(AUJ, 1) }, "dateDepense"],
      [{ dateDepense: ajouterJours(AUJ, -400) }, "dateDepense"],
      [{ dateDepense: "2026-02-30" }, "dateDepense"],
      [{ categorie: "loyer" }, "categorie"],
      [{ libelle: " " }, "libelle"],
      [{ montant: "0" }, "montant"],
      [{ montant: "12,5" }, "montant"],
      [{ montant: "99999999" }, "montant"],
    ];
    for (const [modif, champ] of cas) {
      const r = await enregistrerDepense(db, gestA, { ...base, ...modif }, AUJ);
      expect(r, JSON.stringify(modif)).toMatchObject({ ok: false, champ });
    }
  });

  it("réserve la saisie des dépenses au gestionnaire", async () => {
    for (const a of [partA1, blanchA]) {
      const r = await enregistrerDepense(db, a, { categorie: "autre", libelle: "Essai", montant: "100", dateDepense: AUJ }, AUJ);
      expect(r.ok).toBe(false);
    }
    expect((await depensesDeLaPeriode(db, pA, periode)).depenses.some((d) => d.libelle === "Essai")).toBe(false);
  });

  /* ---------- situation et mouvements ---------- */

  it("calcule la situation et les mouvements de la période, sans rien d'un autre pressing", async () => {
    // pressing B : une dépense qui ne doit jamais apparaître chez A
    await enregistrerDepense(db, gestB, { categorie: "autre", libelle: "Dépense de B", montant: "777", dateDepense: AUJ }, AUJ);
    // A : une dépense hors période (60 jours avant)
    await enregistrerDepense(db, gestA, { categorie: "maintenance", libelle: "Réparation ancienne", montant: "9000", dateDepense: ajouterJours(AUJ, -60) }, AUJ);
    await enregistrerDepense(db, gestA, { categorie: "energie", libelle: "Électricité", montant: "2000", dateDepense: AUJ }, AUJ);

    const c = await commandeRecuperee(partA2, 3); // 1 050 F dus
    const d = await declarerPaiement(db, partA2, { montant: "1000", mode: "especes" });
    if (!d.ok) throw new Error(d.message);
    const t = await traiterPaiement(db, gestA, d.id, { type: "confirmer" });
    expect(t.ok).toBe(true);

    // indemnisation de 300 F sur un incident d'une autre commande
    const enCours = await commandeEnTraitement(partA2, 1);
    const inc = await incidentSur(enCours.id);
    const ind = await traiterIncident(db, gestA, inc.id, { statut: "indemnise", note: "Remboursement de la chemise tachée", montant: "300" });
    expect(ind.ok).toBe(true);

    const s = await situationFinanciere(db, pA, periode);
    expect(s).toMatchObject({ facture: 1050, encaisse: 1000, depenses: 14500, indemnisations: 300, tresorerie: 1000 - 14500 - 300, resteDu: 50, avances: 0 });

    const { mouvements, tronque } = await mouvementsDeLaPeriode(db, pA, periode);
    expect(tronque).toBe(false);
    expect(mouvements.map((m) => [m.nature, m.sens, m.montant]).sort()).toEqual(
      [
        ["depense", "sortie", 12500],
        ["depense", "sortie", 2000],
        ["indemnisation", "sortie", 300],
        ["paiement", "entree", 1000],
      ].sort(),
    );
    expect(mouvements.some((m) => m.libelle === "Réparation ancienne" || m.libelle === "Dépense de B")).toBe(false);
    // la période plus large voit la dépense ancienne
    const large = await situationFinanciere(db, pA, { du: ajouterJours(AUJ, -90), au: AUJ });
    expect(large.depenses).toBe(14500 + 9000);
    // B ne voit que sa dépense
    const sB = await situationFinanciere(db, pB, periode);
    expect(sB).toMatchObject({ facture: 0, encaisse: 0, depenses: 777, indemnisations: 0 });
    expect(c.id).toBeTruthy();
  });

  /* ---------- incidents ---------- */

  it("prévient les gestionnaires d'un nouvel incident et suit son traitement jusqu'à la résolution", async () => {
    const c = await commandeEnTraitement(partA1, 2);
    const inc = await incidentSur(c.id);
    const [notifGest] = await db
      .select()
      .from(schema.notifications)
      .where(and(eq(schema.notifications.destinataireId, gestA.id), eq(schema.notifications.titre, `Nouvel incident ${inc.numero} sur ${(await numero(c.id))}`)));
    expect(notifGest?.lien).toBe("/gestion/incidents");

    expect(await traiterIncident(db, gestA, inc.id, { statut: "en_traitement" })).toMatchObject({ ok: true, statut: "en_traitement" });
    expect(await traiterIncident(db, gestA, inc.id, { statut: "resolu", note: "" })).toMatchObject({ ok: false, champ: "note" });
    expect(await traiterIncident(db, gestA, inc.id, { statut: "indemnise", note: "Remboursement", montant: "0" })).toMatchObject({ ok: false, champ: "montant" });
    expect(await traiterIncident(db, gestA, inc.id, { statut: "rouvert" })).toMatchObject({ ok: false });
    expect(await traiterIncident(db, gestA, inc.id, { statut: "resolu", note: "Détachage refait, article rendu propre." })).toMatchObject({ ok: true, statut: "resolu" });

    const [ligne] = await db.select().from(schema.incidents).where(eq(schema.incidents.id, inc.id));
    expect(ligne).toMatchObject({ statut: "resolu", traitePar: gestA.id, noteTraitement: "Détachage refait, article rendu propre.", montantIndemnisation: null });
    expect(ligne.resoluLe).toBeInstanceOf(Date);

    // clos : plus aucune transition
    const encore = await traiterIncident(db, gestA, inc.id, { statut: "indemnise", note: "Après coup", montant: "500" });
    expect(encore).toMatchObject({ ok: false });

    // le partenaire a reçu la prise en charge et la résolution, avec la note
    const notes = await db.select().from(schema.notifications).where(and(eq(schema.notifications.destinataireId, partA1.id), eq(schema.notifications.type, "incident")));
    expect(notes.map((n) => n.titre)).toEqual(expect.arrayContaining([`Incident ${inc.numero} pris en charge`, `Incident ${inc.numero} résolu`]));
    expect(notes.find((n) => n.titre.endsWith("résolu"))?.corps).toContain("Détachage refait");

    const { ouverts, clos } = await incidentsAGerer(db, pA);
    expect(ouverts.some((i) => i.id === inc.id)).toBe(false);
    expect(clos.find((i) => i.id === inc.id)).toMatchObject({ noteTraitement: "Détachage refait, article rendu propre.", partenaire: expect.any(String) });
  });

  it("refuse le suivi d'incident à un autre rôle, à un autre pressing et pour un identifiant inventé, avec la même réponse", async () => {
    const c = await commandeEnTraitement(partA1, 1);
    const inc = await incidentSur(c.id);
    for (const a of [blanchA, partA1]) expect((await traiterIncident(db, a, inc.id, { statut: "en_traitement" })).ok).toBe(false);
    const autre = await traiterIncident(db, gestB, inc.id, { statut: "en_traitement" });
    const invente = await traiterIncident(db, gestA, "00000000-0000-4000-8000-000000000000", { statut: "en_traitement" });
    const malforme = await traiterIncident(db, gestA, "pas-un-uuid", { statut: "en_traitement" });
    expect(autre).toEqual({ ok: false, message: INCIDENT_INTROUVABLE });
    expect(invente).toEqual(autre);
    expect(malforme).toEqual(autre);
    const [l] = await db.select({ statut: schema.incidents.statut }).from(schema.incidents).where(eq(schema.incidents.id, inc.id));
    expect(l.statut).toBe("declare");
  });

  it("deux décisions simultanées sur un incident : une seule passe", async () => {
    const c = await commandeEnTraitement(partA1, 1);
    const inc = await incidentSur(c.id);
    const [r1, r2] = await Promise.all([
      traiterIncident(db, gestA, inc.id, { statut: "resolu", note: "Réglé à l'amiable" }),
      traiterIncident(db, gestA, inc.id, { statut: "indemnise", note: "Remboursé", montant: "1000" }),
    ]);
    expect([r1.ok, r2.ok].filter(Boolean)).toHaveLength(1);
    const journal = await db.select().from(schema.journalAudit).where(and(eq(schema.journalAudit.objetId, inc.id), eq(schema.journalAudit.action, "incident.traiter")));
    expect(journal).toHaveLength(1);
  });

  /* ---------- alertes ---------- */

  it("signale retards, étapes bloquées, incidents ouverts et soldes au-dessus du seuil, avec témoins", async () => {
    // commande en traitement depuis maintenant, promise pour après-demain
    const c = await commandeEnTraitement(partA1, 1);
    const n = await numero(c.id);

    // témoin : une heure plus tard, rien n'est ni bloqué ni en retard
    const tot = await alertesDuPressing(db, pA, new Date(Date.now() + HEURE));
    expect(tot.blocages.some((b) => b.id === c.id)).toBe(false);
    expect(tot.retards.some((r) => r.id === c.id)).toBe(false);

    // cinq jours plus tard : bloquée (délai 24 h) et en retard (promise à J+2)
    const tard = await alertesDuPressing(db, pA, new Date(Date.now() + 5 * 24 * HEURE));
    expect(tard.blocages.find((b) => b.id === c.id)).toMatchObject({ numero: n, etape: "etiquetage" });
    expect(tard.blocages.find((b) => b.id === c.id)!.heures).toBeGreaterThanOrEqual(5 * 24 - 1);
    expect(tard.retards.find((r) => r.id === c.id)).toMatchObject({ numero: n, statut: "en_traitement", joursRetard: 3 });
    expect(tard.delaiEtapeBloqueeHeures).toBe(24);

    // une étape validée remet le compteur à zéro
    const v = await transitionner(db, blanchA, c.id, { type: "valider_etape", etape: "etiquetage" });
    expect(v.ok).toBe(true);
    const apres = await alertesDuPressing(db, pA, new Date(Date.now() + 2 * HEURE));
    expect(apres.blocages.some((b) => b.id === c.id)).toBe(false);

    // incidents : les ouverts seulement
    const ouverts = (await incidentsAGerer(db, pA)).ouverts.map((i) => i.id).sort();
    expect(apres.incidents.map((i) => i.id).sort()).toEqual(ouverts);
    expect(ouverts.length).toBeGreaterThan(0);

    // soldes : partA1 n'a rien récupéré → sous le seuil ; on lui fait dépasser 1 000 F
    expect(apres.soldes.some((s) => s.id === partA1.id)).toBe(false);
    await commandeRecuperee(partA1, 4); // 1 400 F
    const soldes = await alertesDuPressing(db, pA);
    expect(soldes.soldes.find((s) => s.id === partA1.id)?.solde).toBe(1400);
    expect(soldes.total).toBe(soldes.retards.length + soldes.blocages.length + soldes.incidents.length + soldes.soldes.length);

    // B ne voit rien de A
    const b = await alertesDuPressing(db, pB, new Date(Date.now() + 5 * 24 * HEURE));
    expect(b.total).toBe(0);
  });

  /* ---------- rappel de solde ---------- */

  it("envoie un rappel de solde au plus une fois par 24 h, seulement à un partenaire qui doit quelque chose", async () => {
    // partA1 doit 1 400 F (test précédent)
    const r = await envoyerRappelSolde(db, gestA, partA1.id);
    expect(r).toMatchObject({ ok: true, solde: 1400 });
    const [notif] = await db
      .select()
      .from(schema.notifications)
      .where(and(eq(schema.notifications.destinataireId, partA1.id), eq(schema.notifications.type, "rappel_solde")));
    expect(notif).toMatchObject({ titre: "Rappel : 1 400 F à régler au pressing", lien: "/partenaire/solde" });

    const encore = await envoyerRappelSolde(db, gestA, partA1.id);
    expect(encore).toMatchObject({ ok: false });
    if (!encore.ok) expect(encore.message).toContain("24 heures");

    // 25 h plus tard, c'est de nouveau possible
    expect((await envoyerRappelSolde(db, gestA, partA1.id, new Date(Date.now() + 25 * HEURE))).ok).toBe(true);

    const partA3 = await creerPersonne(db, pA, "partenaire", "21000009");
    // partA2 doit 50 F : deux rappels simultanés → un seul
    const [x, y] = await Promise.all([envoyerRappelSolde(db, gestA, partA2.id), envoyerRappelSolde(db, gestA, partA2.id)]);
    expect([x.ok, y.ok].filter(Boolean)).toHaveLength(1);

    // rien à régler
    expect(await envoyerRappelSolde(db, gestA, partA3.id)).toMatchObject({ ok: false });
    // autre pressing, identifiant inventé, mauvais rôle : même réponse
    const autre = await envoyerRappelSolde(db, gestA, partB.id);
    expect(autre).toEqual({ ok: false, message: PARTENAIRE_INTROUVABLE });
    expect(await envoyerRappelSolde(db, gestA, blanchA.id)).toEqual(autre);
    expect(await envoyerRappelSolde(db, gestA, "00000000-0000-4000-8000-000000000000")).toEqual(autre);
    // réservé au gestionnaire
    expect((await envoyerRappelSolde(db, partA2, partA1.id)).ok).toBe(false);
  });

  async function numero(commandeId: string) {
    const [c] = await db.select({ numero: schema.commandes.numero }).from(schema.commandes).where(eq(schema.commandes.id, commandeId));
    return c.numero;
  }
});
