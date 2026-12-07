/**
 * Tests d'intégration sur une vraie base PostgreSQL (aucune simulation).
 * Base dédiée `<base>_test`, supprimée puis recréée et migrée à chaque exécution.
 * Ignorés si DATABASE_URL est absente (ex. CI sans base).
 */
import "dotenv/config";
import { eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Client, Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import * as schema from "@/db/schema";
import { ETAPES, type Acteur } from "@/domain/commande/machine";
import { INTROUVABLE, type BaseDeDonnees } from "./base";
import { creerClient, creerCommande, transitionner } from "./commandes";
import { catalogueActif, lireCommande, listerClients, listerCommandes } from "./lectures-partenaire";

const URL_APP = process.env.DATABASE_URL;
const AUJ = "2026-12-07";

function urlDeTest(url: string): string {
  const u = new URL(url);
  u.pathname = `${u.pathname.replace(/^\//, "")}_test`;
  if (!u.pathname.endsWith("_test")) throw new Error("garde-fou : la base de test doit finir par _test");
  return u.toString();
}

// base réelle + disque lent : 5 s par défaut ne suffisent pas pour un circuit complet
describe.skipIf(!URL_APP)("services commandes (base réelle)", { timeout: 180_000 }, () => {
  let pool: Pool;
  let db: BaseDeDonnees;

  // acteurs
  let partA1: Acteur, partA2: Acteur, blanchA: Acteur, adminA: Acteur, partB: Acteur;
  let chemiseA: string, boubouA: string, chemiseB: string;
  let clientA1: string, clientA2: string, clientB: string;

  beforeAll(async () => {
    const urlTest = urlDeTest(URL_APP!);
    const nomBase = new URL(urlTest).pathname.slice(1);
    const admin = new Client({ connectionString: URL_APP });
    await admin.connect();
    await admin.query(`drop database if exists "${nomBase}" with (force)`);
    await admin.query(`create database "${nomBase}"`);
    await admin.end();

    pool = new Pool({ connectionString: urlTest, max: 12 });
    db = drizzle({ client: pool, schema, casing: "snake_case" });
    await migrate(db, { migrationsFolder: "drizzle" });

    const [pA, pB] = await db
      .insert(schema.pressings)
      .values([{ nom: "Pressing A" }, { nom: "Pressing B" }])
      .returning({ id: schema.pressings.id });

    const personne = async (pressingId: string, role: Acteur["role"], tel: string): Promise<Acteur> => {
      const [u] = await db
        .insert(schema.utilisateurs)
        .values({ pressingId, nom: `${role} ${tel}`, telephone: `+22901${tel}`, email: `${tel}@test.invalid`, role })
        .returning({ id: schema.utilisateurs.id });
      return { id: u.id, role, pressingId };
    };
    partA1 = await personne(pA.id, "partenaire", "00000001");
    partA2 = await personne(pA.id, "partenaire", "00000002");
    blanchA = await personne(pA.id, "blanchisseur", "00000003");
    adminA = await personne(pA.id, "admin", "00000004");
    partB = await personne(pB.id, "partenaire", "00000005");

    const articles = await db
      .insert(schema.articlesCatalogue)
      .values([
        { pressingId: pA.id, code: "CHEMISE", nom: "Chemise", prixClient: 500, prixPressing: 350 },
        { pressingId: pA.id, code: "BOUBOU", nom: "Boubou bazin", prixClient: 2500, prixPressing: 1800 },
        { pressingId: pB.id, code: "CHEMISE", nom: "Chemise B", prixClient: 10, prixPressing: 1 },
      ])
      .returning({ id: schema.articlesCatalogue.id });
    [chemiseA, boubouA, chemiseB] = articles.map((a) => a.id);

    const nouveauClient = async (a: Acteur, tel: string) => {
      const r = await creerClient(db, a, { nom: `Client ${tel}`, telephone: `01${tel}`, quartier: "Cadjèhoun" });
      if (!r.ok) throw new Error(r.message);
      return r.client.id;
    };
    clientA1 = await nouveauClient(partA1, "11111111");
    clientA2 = await nouveauClient(partA2, "22222222");
    clientB = await nouveauClient(partB, "33333333");
  }, 300_000);

  afterAll(async () => {
    await pool?.end();
  });

  const commandeType = (clientId: string, extra: Record<string, unknown> = {}) => ({
    clientId,
    articles: [
      { articleId: chemiseA, quantite: 3 },
      { articleId: boubouA, quantite: 1 },
    ],
    observations: "bouton manquant",
    datePromise: "2026-12-09",
    ...extra,
  });

  async function nouvelleCommande(a = partA1, client = clientA1) {
    const r = await creerCommande(db, a, commandeType(client), AUJ);
    if (!r.ok) throw new Error(r.message);
    return r;
  }

  /* ---------- clients ---------- */
  describe("clients", () => {
    it("refuse un doublon de téléphone dans le même carnet, accepte chez un autre partenaire", async () => {
      expect(await creerClient(db, partA1, { nom: "Doublon", telephone: "01 11 11 11 11" })).toMatchObject({ ok: false, champ: "telephone" });
      expect((await creerClient(db, partA2, { nom: "Même numéro", telephone: "0111111111" })).ok).toBe(true);
    });
    it("un blanchisseur ne crée pas de client", async () => {
      expect((await creerClient(db, blanchA, { nom: "X", telephone: "0144444444" })).ok).toBe(false);
    });
    it("chaque partenaire ne voit que son carnet", async () => {
      const a1 = await listerClients(db, partA1);
      expect(a1.map((c) => c.id)).toContain(clientA1);
      expect(a1.map((c) => c.id)).not.toContain(clientA2);
      expect((await listerClients(db, partB)).map((c) => c.id)).toEqual([clientB]);
    });
  });

  /* ---------- prise de commande ---------- */
  describe("prise de commande", () => {
    it("calcule les montants en base, numérote, étiquette, trace", async () => {
      const r = await nouvelleCommande();
      expect(r.numero).toMatch(/^CMD-\d{4}$/);
      const d = await lireCommande(db, partA1, r.id);
      expect(d).toMatchObject({ statut: "transmise", montantClient: 4000, montantPressing: 2850 });
      expect(d!.pieces).toHaveLength(4);
      expect(d!.pieces[0].etiquette).toBe(`ET-${r.numero.slice(4)}-01`);
      expect(d!.evenements).toEqual([expect.objectContaining({ action: "creer", versStatut: "transmise" })]);
      const journal = await db.select().from(schema.journalAudit).where(eq(schema.journalAudit.objetId, r.id));
      expect(journal.map((j) => j.action)).toEqual(["commande.creer"]);
    });

    it("ignore les montants et prix injectés par le navigateur", async () => {
      const r = await creerCommande(
        db,
        partA1,
        commandeType(clientA1, {
          montantPressing: 0,
          montantClient: 1,
          articles: [{ articleId: chemiseA, quantite: 2, prixPressingUnitaire: 0, prixClientUnitaire: 0 }],
        }),
        AUJ,
      );
      expect(r.ok).toBe(true);
      if (r.ok) expect(await lireCommande(db, partA1, r.id)).toMatchObject({ montantClient: 1000, montantPressing: 700 });
    });

    it.each([
      ["le client d'un autre partenaire", () => commandeType(clientA2), "pas dans votre carnet"],
      ["un client d'un autre pressing", () => commandeType(clientB), "pas dans votre carnet"],
      ["un article d'un autre pressing", () => commandeType(clientA1, { articles: [{ articleId: chemiseB, quantite: 1 }] }), "n'est plus proposé"],
      ["une date passée", () => commandeType(clientA1, { datePromise: "2026-12-01" }), "passé"],
    ])("refuse %s", async (_, saisie, message) => {
      const r = await creerCommande(db, partA1, saisie(), AUJ);
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.message).toContain(message);
    });

    it("un blanchisseur ou un admin ne prend pas de commande", async () => {
      expect((await creerCommande(db, blanchA, commandeType(clientA1), AUJ)).ok).toBe(false);
      expect((await creerCommande(db, adminA, commandeType(clientA1), AUJ)).ok).toBe(false);
    });

    it("des prises simultanées obtiennent des numéros distincts", async () => {
      const rs = await Promise.all(Array.from({ length: 6 }, () => creerCommande(db, partA1, commandeType(clientA1), AUJ)));
      const numeros = rs.map((r) => (r.ok ? r.numero : r.message));
      expect(rs.every((r) => r.ok)).toBe(true);
      expect(new Set(numeros).size).toBe(6);
    });

    it("les numéros sont propres à chaque pressing", async () => {
      const r = await creerCommande(
        db,
        partB,
        { clientId: clientB, articles: [{ articleId: chemiseB, quantite: 1 }], datePromise: "2026-12-09" },
        AUJ,
      );
      if (!r.ok) throw new Error(r.message);
      expect(r.numero).toBe("CMD-0001");
    });
  });

  /* ---------- contrôle d'accès (IDOR) ---------- */
  describe("contrôle d'accès", () => {
    it("un autre partenaire ou un autre pressing ne lit rien", async () => {
      const r = await nouvelleCommande();
      expect(await lireCommande(db, partA2, r.id)).toBeNull();
      expect(await lireCommande(db, partB, r.id)).toBeNull();
      expect((await listerCommandes(db, partA2)).map((c) => c.id)).not.toContain(r.id);
      expect((await listerCommandes(db, partB)).map((c) => c.id)).not.toContain(r.id);
      expect(await lireCommande(db, partA1, "pas-un-uuid")).toBeNull();
    });

    it("un autre partenaire ou un autre pressing ne modifie rien, avec le même message que « inexistante »", async () => {
      const r = await nouvelleCommande();
      for (const intrus of [partA2, partB]) {
        expect(await transitionner(db, intrus, r.id, { type: "annuler", motif: "test" })).toEqual({ ok: false, message: INTROUVABLE });
      }
      expect(await transitionner(db, partA1, crypto.randomUUID(), { type: "annuler", motif: "x" })).toEqual({ ok: false, message: INTROUVABLE });
      expect(await transitionner(db, partA1, "1 OR 1=1", { type: "annuler", motif: "x" })).toEqual({ ok: false, message: INTROUVABLE });
      expect((await lireCommande(db, partA1, r.id))!.statut).toBe("transmise");
    });

    it("le catalogue proposé est celui du pressing de l'acteur", async () => {
      const ids = (await catalogueActif(db, partA1.pressingId)).map((a) => a.id);
      expect(ids).toContain(chemiseA);
      expect(ids).not.toContain(chemiseB);
    });
  });

  /* ---------- circuit complet ---------- */
  describe("circuit d'une commande", () => {
    it("transmise → réception → 5 étapes → prête → récupérée → clôturée", async () => {
      const { id } = await nouvelleCommande();
      const pieces = (await lireCommande(db, partA1, id))!.pieces.map((p) => p.id);
      const verdicts = Object.fromEntries(pieces.map((p) => [p, "conforme"]));

      // le navigateur ne peut pas réduire la liste des pièces à contrôler
      const partiel = Object.fromEntries(pieces.slice(1).map((p) => [p, "conforme"]));
      expect(await transitionner(db, blanchA, id, { type: "receptionner", verdicts: partiel, piecesAttendues: pieces.slice(1) })).toMatchObject({ ok: false });
      // un écart doit être décrit
      expect(
        await transitionner(db, blanchA, id, { type: "receptionner", verdicts: { ...verdicts, [pieces[0]]: "ecart" } }),
      ).toMatchObject({ ok: false, message: expect.stringContaining("écart") });
      // le partenaire ne réceptionne pas lui-même
      expect((await transitionner(db, partA1, id, { type: "receptionner", verdicts })).ok).toBe(false);

      expect(
        await transitionner(db, blanchA, id, {
          type: "receptionner",
          verdicts: { ...verdicts, [pieces[0]]: "ecart" },
          commentaires: { [pieces[0]]: "Tache sur le col" },
        }),
      ).toEqual({ ok: true, statut: "en_traitement", etape: "etiquetage" });

      // pas de saut d'étape
      expect((await transitionner(db, blanchA, id, { type: "valider_etape", etape: "tri" })).ok).toBe(false);
      for (const etape of ETAPES) expect((await transitionner(db, blanchA, id, { type: "valider_etape", etape })).ok).toBe(true);
      expect((await lireCommande(db, partA1, id))!.statut).toBe("prete");

      // récupération : chaque pièce vérifiée, par le partenaire propriétaire seulement
      expect((await transitionner(db, partA1, id, { type: "recuperer", piecesVerifiees: pieces.slice(1) })).ok).toBe(false);
      expect(await transitionner(db, partA2, id, { type: "recuperer", piecesVerifiees: pieces })).toEqual({ ok: false, message: INTROUVABLE });
      expect(await transitionner(db, partA1, id, { type: "recuperer", piecesVerifiees: pieces })).toMatchObject({ ok: true, statut: "remise_partenaire" });
      expect(await transitionner(db, partA1, id, { type: "remettre_client" })).toMatchObject({ ok: true, statut: "cloturee" });

      const d = (await lireCommande(db, partA1, id))!;
      expect(d.evenements.map((e) => e.action)).toEqual([
        "creer",
        "receptionner",
        ...ETAPES.map(() => "valider_etape"),
        "recuperer",
        "remettre_client",
      ]);
      expect(d.evenements[1].ecarts).toBe(1);

      const [c] = await db.select().from(schema.commandes).where(eq(schema.commandes.id, id));
      expect(c.recueLe && c.preteLe && c.remisePartenaireLe && c.clotureeLe).toBeTruthy();

      const ctrl = await db.select().from(schema.controles).where(eq(schema.controles.commandeId, id));
      expect(ctrl.map((x) => x.type).sort()).toEqual(["reception", "remise"]);
      const ecarts = await db.select().from(schema.controlePieces).where(eq(schema.controlePieces.verdict, "ecart"));
      expect(ecarts.some((e) => e.commentaire === "Tache sur le col")).toBe(true);
    });

    it("annulation : seulement avant le dépôt, avec un motif", async () => {
      const { id } = await nouvelleCommande();
      expect((await transitionner(db, partA1, id, { type: "annuler", motif: "   " })).ok).toBe(false);
      expect(await transitionner(db, partA1, id, { type: "annuler", motif: "Client injoignable" })).toMatchObject({ ok: true, statut: "annulee" });

      const { id: id2 } = await nouvelleCommande();
      const pieces = (await lireCommande(db, partA1, id2))!.pieces.map((p) => p.id);
      await transitionner(db, blanchA, id2, { type: "receptionner", verdicts: Object.fromEntries(pieces.map((p) => [p, "conforme"])) });
      expect((await transitionner(db, partA1, id2, { type: "annuler", motif: "trop tard" })).ok).toBe(false);
    });

    it("deux validations simultanées de la même étape : une seule passe", async () => {
      const { id } = await nouvelleCommande();
      const pieces = (await lireCommande(db, partA1, id))!.pieces.map((p) => p.id);
      await transitionner(db, blanchA, id, { type: "receptionner", verdicts: Object.fromEntries(pieces.map((p) => [p, "conforme"])) });
      const rs = await Promise.all([
        transitionner(db, blanchA, id, { type: "valider_etape", etape: "etiquetage" }),
        transitionner(db, blanchA, id, { type: "valider_etape", etape: "etiquetage" }),
      ]);
      expect(rs.filter((r) => r.ok)).toHaveLength(1);
      expect((await lireCommande(db, partA1, id))!.etape).toBe("lavage");
    });

    it("l'historique reste en ajout seul", async () => {
      const { id } = await nouvelleCommande();
      await expect(
        db.execute(sql`update ${schema.evenementsCommande} set ${sql.identifier("action")} = 'falsifie' where ${schema.evenementsCommande.commandeId} = ${id}`),
      ).rejects.toThrow();
    });
  });
});
