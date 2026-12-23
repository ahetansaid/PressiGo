/**
 * Paiements et notifications, sur une vraie base PostgreSQL (`<base>_test_paiements`).
 */
import "dotenv/config";
import { and, eq } from "drizzle-orm";
import type { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import * as schema from "@/db/schema";
import { ETAPES, type Acteur } from "@/domain/commande/machine";
import { MAX_PAIEMENTS_EN_ATTENTE } from "@/domain/paiement";
import type { BaseDeDonnees } from "./base";
import { creerBaseDeTest, creerPersonne } from "./base-de-test";
import { creerClient, creerCommande, transitionner } from "./commandes";
import { listerClients, listerCommandes } from "./lectures-partenaire";
import { marquerToutesLues, mesNotifications, nombreNonLues } from "./notifications";
import { compteDuPartenaire, comptesPartenaires, declarerPaiement, PAIEMENT_INTROUVABLE, paiementsDuPressing, traiterPaiement } from "./paiements";

const URL_APP = process.env.DATABASE_URL;
const AUJ = "2026-12-07";

describe.skipIf(!URL_APP)("paiements et notifications (base réelle)", { timeout: 180_000 }, () => {
  let pool: Pool;
  let db: BaseDeDonnees;
  let pA: string, pB: string;
  let partA1: Acteur, partA2: Acteur, partA3: Acteur, blanchA: Acteur, gestA: Acteur, gestA2: Acteur, partB: Acteur, gestB: Acteur, blanchB: Acteur;
  let chemiseA: string, chemiseB: string;
  const clients = new Map<string, string>();

  beforeAll(async () => {
    ({ db, pool } = await creerBaseDeTest(URL_APP!, "paiements"));
    [{ id: pA }, { id: pB }] = await db
      .insert(schema.pressings)
      .values([{ nom: "Pressing A", seuilSoldePartenaire: 1000 }, { nom: "Pressing B" }])
      .returning({ id: schema.pressings.id });

    partA1 = await creerPersonne(db, pA, "partenaire", "20000001");
    partA2 = await creerPersonne(db, pA, "partenaire", "20000002");
    partA3 = await creerPersonne(db, pA, "partenaire", "20000010");
    blanchA = await creerPersonne(db, pA, "blanchisseur", "20000003");
    gestA = await creerPersonne(db, pA, "gestionnaire", "20000004");
    gestA2 = await creerPersonne(db, pA, "gestionnaire", "20000008");
    partB = await creerPersonne(db, pB, "partenaire", "20000005");
    gestB = await creerPersonne(db, pB, "gestionnaire", "20000006");
    blanchB = await creerPersonne(db, pB, "blanchisseur", "20000007");
    // un gestionnaire désactivé ne reçoit rien
    const inactif = await creerPersonne(db, pA, "gestionnaire", "20000009");
    await db.update(schema.utilisateurs).set({ actif: false }).where(eq(schema.utilisateurs.id, inactif.id));

    const art = await db
      .insert(schema.articlesCatalogue)
      .values([
        { pressingId: pA, code: "CHEMISE", nom: "Chemise", prixClient: 500, prixPressing: 350 },
        { pressingId: pB, code: "CHEMISE", nom: "Chemise", prixClient: 500, prixPressing: 350 },
      ])
      .returning({ id: schema.articlesCatalogue.id });
    [chemiseA, chemiseB] = art.map((a) => a.id);

    for (const [a, tel] of [
      [partA1, "31111111"],
      [partA2, "32222222"],
      [partA3, "30000000"],
      [partB, "33333333"],
    ] as const) {
      const r = await creerClient(db, a, { nom: `Client ${tel}`, telephone: `01${tel}` });
      if (!r.ok) throw new Error(r.message);
      clients.set(a.id, r.client.id);
    }
  }, 300_000);

  afterAll(async () => {
    await pool?.end();
  });

  /** Commande de `quantite` chemises (350 F pièce dus au pressing), menée jusqu'à la récupération par le partenaire. */
  async function commandeRecuperee(a: Acteur, quantite: number) {
    const pB_ = a.pressingId === pB;
    const blanch = pB_ ? blanchB : blanchA;
    const r = await creerCommande(db, a, { clientId: clients.get(a.id)!, articles: [{ articleId: pB_ ? chemiseB : chemiseA, quantite }], datePromise: "2026-12-09" }, AUJ);
    if (!r.ok) throw new Error(r.message);
    const pieces = (await db.select({ id: schema.pieces.id }).from(schema.pieces).where(eq(schema.pieces.commandeId, r.id))).map((p) => p.id);
    const etapes = [
      { acteur: blanch, demande: { type: "receptionner", verdicts: Object.fromEntries(pieces.map((p) => [p, "conforme"])) } },
      ...ETAPES.map((etape) => ({ acteur: blanch, demande: { type: "valider_etape", etape } })),
      { acteur: a, demande: { type: "recuperer", piecesVerifiees: pieces } },
    ];
    for (const e of etapes) {
      const t = await transitionner(db, e.acteur, r.id, e.demande);
      if (!t.ok) throw new Error(t.message);
    }
    return r;
  }

  async function declarer(a: Acteur, montant: string, mode = "especes", reference?: string) {
    const r = await declarerPaiement(db, a, { montant, mode, reference });
    if (!r.ok) throw new Error(r.message);
    return r.id;
  }

  describe("déclaration par le partenaire", () => {
    it("enregistre un paiement à confirmer, prévient les gestionnaires actifs du pressing et le journalise", async () => {
      const r = await declarerPaiement(db, partA2, { montant: "1 050 F", mode: "mobile_money", reference: "MM-7781" });
      expect(r).toMatchObject({ ok: true, montant: 1050 });
      if (!r.ok) return;

      const [p] = await db.select().from(schema.paiements).where(eq(schema.paiements.id, r.id));
      expect(p).toMatchObject({ statut: "declare", montant: 1050, mode: "mobile_money", reference: "MM-7781", partenaireId: partA2.id, traitePar: null });

      const notifs = await db.select().from(schema.notifications).where(eq(schema.notifications.type, "paiement"));
      const destinataires = notifs.filter((n) => n.titre.includes("1 050 F")).map((n) => n.destinataireId).sort();
      expect(destinataires).toEqual([gestA.id, gestA2.id].sort());
      expect(notifs.find((n) => n.destinataireId === gestA.id)?.lien).toBe("/gestion/paiements");

      const [j] = await db.select().from(schema.journalAudit).where(and(eq(schema.journalAudit.objetId, r.id), eq(schema.journalAudit.action, "paiement.declarer")));
      expect(j?.auteurId).toBe(partA2.id);
    });

    it("refuse une saisie invalide en désignant le champ, et le mobile money sans référence", async () => {
      expect(await declarerPaiement(db, partA2, { montant: "abc", mode: "especes" })).toMatchObject({ ok: false, champ: "montant" });
      expect(await declarerPaiement(db, partA2, { montant: "0", mode: "especes" })).toMatchObject({ ok: false, champ: "montant" });
      expect(await declarerPaiement(db, partA2, { montant: "5000", mode: "cheque" })).toMatchObject({ ok: false, champ: "mode" });
      expect(await declarerPaiement(db, partA2, { montant: "5000", mode: "mobile_money" })).toMatchObject({ ok: false, champ: "reference" });
    });

    it("n'accepte que le partenaire lui-même", async () => {
      for (const a of [gestA, blanchA]) {
        expect((await declarerPaiement(db, a, { montant: "5000", mode: "especes" })).ok).toBe(false);
      }
    });

    it(`plafonne à ${MAX_PAIEMENTS_EN_ATTENTE} paiements en attente, même envoyés en même temps`, async () => {
      const essais = await Promise.all(
        Array.from({ length: MAX_PAIEMENTS_EN_ATTENTE + 4 }, () => declarerPaiement(db, partA3, { montant: "100", mode: "especes" })),
      );
      expect(essais.filter((e) => e.ok)).toHaveLength(MAX_PAIEMENTS_EN_ATTENTE);
      expect(essais.find((e) => !e.ok)).toMatchObject({ message: expect.stringContaining("en attente") });
    });
  });

  describe("confirmation par le gestionnaire", () => {
    it("répartit le paiement sur les commandes dues, de la plus ancienne à la plus récente", async () => {
      const ancienne = await commandeRecuperee(partA1, 2); // 700 F
      const recente = await commandeRecuperee(partA1, 3); // 1 050 F
      const avant = await compteDuPartenaire(db, pA, partA1.id);
      expect(avant).toMatchObject({ totalDu: 1750, confirme: 0, solde: 1750, situation: "au_dessus" });

      const id = await declarer(partA1, "1000");
      expect((await compteDuPartenaire(db, pA, partA1.id)).solde).toBe(1750); // une déclaration ne change pas le solde
      expect((await compteDuPartenaire(db, pA, partA1.id)).enAttente).toBe(1000);

      const r = await traiterPaiement(db, gestA, id, { type: "confirmer" });
      expect(r).toEqual({ ok: true, statut: "confirme", montant: 1000, affecte: 1000, avance: 0 });

      const affect = await db.select().from(schema.paiementCommandes).where(eq(schema.paiementCommandes.paiementId, id));
      expect(Object.fromEntries(affect.map((x) => [x.commandeId, x.montantAffecte]))).toEqual({ [ancienne.id]: 700, [recente.id]: 300 });

      const apres = await compteDuPartenaire(db, pA, partA1.id);
      expect(apres).toMatchObject({ solde: 750, confirme: 1000, enAttente: 0, situation: "sous_seuil" });
      expect(apres.commandes.map((c) => [c.numero, c.reglement])).toEqual([
        [recente.numero, "partiel"],
        [ancienne.numero, "paye"],
      ]);

      const [p] = await db.select().from(schema.paiements).where(eq(schema.paiements.id, id));
      expect(p).toMatchObject({ statut: "confirme", traitePar: gestA.id });
      const notif = (await mesNotifications(db, partA1)).find((n) => n.titre.includes("1 000 F confirmé"));
      expect(notif?.lien).toBe("/partenaire/solde");
    });

    it("garde le surplus en avance, puis le paiement suivant reprend là où le précédent s'est arrêté", async () => {
      const avance = await traiterPaiement(db, gestA, await declarer(partA1, "1000"), { type: "confirmer" });
      expect(avance).toMatchObject({ ok: true, affecte: 750, avance: 250 });
      expect((await compteDuPartenaire(db, pA, partA1.id)).solde).toBe(-250);
      expect((await comptesPartenaires(db, pA)).comptes.find((c) => c.id === partA1.id)?.situation).toBe("a_jour");

      const nouvelle = await commandeRecuperee(partA1, 1); // 350 F
      const r = await traiterPaiement(db, gestA, await declarer(partA1, "500"), { type: "confirmer" });
      expect(r).toMatchObject({ ok: true, affecte: 350, avance: 150 });
      const compte = await compteDuPartenaire(db, pA, partA1.id);
      expect(compte.commandes.find((c) => c.id === nouvelle.id)?.reglement).toBe("paye");
      expect(compte.solde).toBe(-400);
    });

    it("refuse avec un motif obligatoire, sans toucher au solde, et prévient le partenaire", async () => {
      const id = await declarer(partA2, "2000");
      expect(await traiterPaiement(db, gestA, id, { type: "rejeter", motif: "" })).toMatchObject({ ok: false, champ: "motif" });

      const avant = await compteDuPartenaire(db, pA, partA2.id);
      const r = await traiterPaiement(db, gestA, id, { type: "rejeter", motif: "Aucun versement reçu sur le compte." });
      expect(r).toEqual({ ok: true, statut: "rejete", montant: 2000 });
      const apres = await compteDuPartenaire(db, pA, partA2.id);
      expect(apres.solde).toBe(avant.solde);
      expect(apres.paiements.find((p) => p.id === id)).toMatchObject({ statut: "rejete", motifRejet: "Aucun versement reçu sur le compte." });
      expect((await mesNotifications(db, partA2)).some((n) => n.corps === "Motif : Aucun versement reçu sur le compte.")).toBe(true);
    });

    it("ne traite pas deux fois le même paiement, même avec deux clics simultanés", async () => {
      await commandeRecuperee(partA2, 4); // 1 400 F
      const id = await declarer(partA2, "1400");
      const [a, b] = await Promise.all([traiterPaiement(db, gestA, id, { type: "confirmer" }), traiterPaiement(db, gestA2, id, { type: "confirmer" })]);
      expect([a.ok, b.ok].sort()).toEqual([false, true]);
      expect([a, b].find((x) => !x.ok)).toMatchObject({ message: "Ce paiement a déjà été confirmé." });
      const affect = await db.select().from(schema.paiementCommandes).where(eq(schema.paiementCommandes.paiementId, id));
      expect(affect.reduce((s, x) => s + x.montantAffecte, 0)).toBe(1400);
      expect(await traiterPaiement(db, gestA, id, { type: "rejeter", motif: "Erreur de saisie" })).toMatchObject({ ok: false });
    });

    it("refuse un autre rôle, un autre pressing et un identifiant inventé, avec la même réponse", async () => {
      const id = await declarer(partA2, "300");
      for (const a of [partA2, blanchA]) expect((await traiterPaiement(db, a, id, { type: "confirmer" })).ok).toBe(false);
      expect(await traiterPaiement(db, gestB, id, { type: "confirmer" })).toEqual({ ok: false, message: PAIEMENT_INTROUVABLE });
      expect(await traiterPaiement(db, gestA, "00000000-0000-4000-8000-000000000000", { type: "confirmer" })).toEqual({ ok: false, message: PAIEMENT_INTROUVABLE });
      expect(await traiterPaiement(db, gestA, "pas-un-uuid", { type: "confirmer" })).toEqual({ ok: false, message: PAIEMENT_INTROUVABLE });
      const [p] = await db.select({ statut: schema.paiements.statut }).from(schema.paiements).where(eq(schema.paiements.id, id));
      expect(p.statut).toBe("declare");
    });
  });

  describe("lectures du gestionnaire", () => {
    it("liste les paiements à confirmer du pressing seulement, les plus anciens d'abord", async () => {
      await declarer(partB, "999");
      const { aTraiter, traites } = await paiementsDuPressing(db, pA);
      expect(aTraiter.length).toBeGreaterThan(0);
      expect(aTraiter.every((p) => p.statut === "declare" && p.partenaireId !== partB.id)).toBe(true);
      const dates = aTraiter.map((p) => p.declareLe.getTime());
      expect(dates).toEqual([...dates].sort((x, y) => x - y));
      expect(traites.some((p) => p.statut === "rejete" && p.traitePar === `gestionnaire 20000004`)).toBe(true);
      expect((await paiementsDuPressing(db, pB)).aTraiter.map((p) => p.montant)).toEqual([999]);
    });

    it("donne la situation de chaque partenaire du pressing, ceux qui doivent le plus en premier", async () => {
      const { seuil, comptes } = await comptesPartenaires(db, pA);
      expect(seuil).toBe(1000);
      expect(comptes.map((c) => c.id).sort()).toEqual([partA1.id, partA2.id, partA3.id].sort());
      const soldes = comptes.map((c) => c.solde);
      expect(soldes).toEqual([...soldes].sort((x, y) => y - x));
      const a1 = comptes.find((c) => c.id === partA1.id)!;
      expect(a1).toMatchObject({ totalDu: 2100, confirme: 2500, solde: -400, situation: "a_jour" });
      expect(a1.dernierPaiement).toBeInstanceOf(Date);
      expect(comptes.find((c) => c.id === partA3.id)).toMatchObject({ solde: 0, enAttente: 100 * MAX_PAIEMENTS_EN_ATTENTE, dernierPaiement: null });
    });
  });

  describe("sous-requêtes corrélées (régression)", () => {
    it("le carnet compte les commandes de chaque client, et la liste les articles de chaque commande", async () => {
      const clientsA1 = await listerClients(db, partA1);
      expect(clientsA1).toHaveLength(1);
      expect(clientsA1[0].commandes).toBe(3);
      const commandesA1 = await listerCommandes(db, partA1);
      expect(commandesA1.map((c) => c.articles).sort()).toEqual([1, 2, 3]);
    });
  });

  describe("notifications", () => {
    it("chacun ne lit et ne marque que les siennes", async () => {
      const nA1 = await nombreNonLues(db, partA1);
      const nA2 = await nombreNonLues(db, partA2);
      expect(nA1).toBeGreaterThan(0);
      expect(nA2).toBeGreaterThan(0);
      expect((await mesNotifications(db, partA1)).length).toBe(nA1);

      // même identifiant, autre pressing : rien
      expect(await mesNotifications(db, { ...partA1, pressingId: pB })).toEqual([]);

      expect(await marquerToutesLues(db, partA1)).toBe(nA1);
      expect(await nombreNonLues(db, partA1)).toBe(0);
      expect((await mesNotifications(db, partA1)).every((n) => n.lue)).toBe(true);
      expect(await nombreNonLues(db, partA2)).toBe(nA2);
    });

    it("prévient le partenaire de la prise en charge et du « prête »", async () => {
      await marquerToutesLues(db, partA2);
      await commandeRecuperee(partA2, 1);
      const titres = (await mesNotifications(db, partA2, 5)).filter((n) => !n.lue).map((n) => n.titre);
      expect(titres.some((t) => t.endsWith("prise en charge"))).toBe(true);
      expect(titres.some((t) => t.endsWith("est prête"))).toBe(true);
    });
  });
});
