/**
 * Atelier et incidents, sur une vraie base PostgreSQL (`<base>_test_atelier`).
 * Le stockage des photos est remplacé par un double en mémoire (le stockage disque a ses propres tests).
 */
import "dotenv/config";
import { and, count, eq } from "drizzle-orm";
import type { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import * as schema from "@/db/schema";
import { ETAPES, type Acteur } from "@/domain/commande/machine";
import type { Stockage } from "@/lib/stockage";
import { INTROUVABLE, type BaseDeDonnees } from "./base";
import { creerBaseDeTest, creerPersonne } from "./base-de-test";
import { creerClient, creerCommande, transitionner } from "./commandes";
import { clePhotoIncident, declarerIncident, incidentsDeCommande, incidentsDuPressing } from "./incidents";
import { commandesDeclarables, lireFicheAtelier, remisesAtelier, tableauAtelier } from "./lectures-atelier";
import { lireCommande } from "./lectures-partenaire";

const URL_APP = process.env.DATABASE_URL;
const AUJ = "2026-12-07";
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, ...new Array(60).fill(1)]);
const HTML = new TextEncoder().encode("<!DOCTYPE html><script>alert(document.cookie)</script>".padEnd(64));

function stockageMemoire(): Stockage & { fichiers: Map<string, Uint8Array> } {
  const fichiers = new Map<string, Uint8Array>();
  return {
    fichiers,
    async ecrire(cle, octets) {
      if (fichiers.has(cle)) throw new Error("déjà présent");
      fichiers.set(cle, octets);
    },
    async lire(cle) {
      return fichiers.get(cle) ?? null;
    },
  };
}

describe.skipIf(!URL_APP)("atelier et incidents (base réelle)", { timeout: 180_000 }, () => {
  let pool: Pool;
  let db: BaseDeDonnees;
  let pA: string, pB: string;
  let partA1: Acteur, partA2: Acteur, blanchA: Acteur, gestA: Acteur, partB: Acteur, blanchB: Acteur;
  let chemiseA: string, chemiseB: string;
  let clientA1: string, clientB: string;
  const stockage = stockageMemoire();

  beforeAll(async () => {
    ({ db, pool } = await creerBaseDeTest(URL_APP!, "atelier"));
    [{ id: pA }, { id: pB }] = await db
      .insert(schema.pressings)
      .values([{ nom: "Pressing A" }, { nom: "Pressing B" }])
      .returning({ id: schema.pressings.id });

    partA1 = await creerPersonne(db, pA, "partenaire", "10000001");
    partA2 = await creerPersonne(db, pA, "partenaire", "10000002");
    blanchA = await creerPersonne(db, pA, "blanchisseur", "10000003");
    gestA = await creerPersonne(db, pA, "gestionnaire", "10000004");
    partB = await creerPersonne(db, pB, "partenaire", "10000005");
    blanchB = await creerPersonne(db, pB, "blanchisseur", "10000006");

    const art = await db
      .insert(schema.articlesCatalogue)
      .values([
        { pressingId: pA, code: "CHEMISE", nom: "Chemise", prixClient: 500, prixPressing: 350 },
        { pressingId: pB, code: "CHEMISE", nom: "Chemise", prixClient: 500, prixPressing: 350 },
      ])
      .returning({ id: schema.articlesCatalogue.id });
    [chemiseA, chemiseB] = art.map((a) => a.id);

    const client = async (a: Acteur, tel: string) => {
      const r = await creerClient(db, a, { nom: `Client ${tel}`, telephone: `01${tel}` });
      if (!r.ok) throw new Error(r.message);
      return r.client.id;
    };
    clientA1 = await client(partA1, "21111111");
    clientB = await client(partB, "23333333");
  }, 300_000);

  afterAll(async () => {
    await pool?.end();
  });

  async function commande(a = partA1, clientId = clientA1, articleId = chemiseA, quantite = 3) {
    const r = await creerCommande(db, a, { clientId, articles: [{ articleId, quantite }], datePromise: "2026-12-09" }, AUJ);
    if (!r.ok) throw new Error(r.message);
    const pieces = (await db.select({ id: schema.pieces.id }).from(schema.pieces).where(eq(schema.pieces.commandeId, r.id))).map((p) => p.id);
    return { ...r, pieces };
  }

  async function receptionner(id: string, pieces: string[], acteur = blanchA) {
    const r = await transitionner(db, acteur, id, { type: "receptionner", verdicts: Object.fromEntries(pieces.map((p) => [p, "conforme"])) });
    if (!r.ok) throw new Error(r.message);
  }

  async function avancerJusquA(id: string, statut: "prete") {
    for (const etape of ETAPES) {
      const r = await transitionner(db, blanchA, id, { type: "valider_etape", etape });
      if (!r.ok) throw new Error(r.message);
    }
    expect(statut).toBe("prete");
  }

  /* ---------- tableau et fiche ---------- */

  describe("tableau et fiche", () => {
    it("montre les commandes du pressing à réceptionner et en cours, jamais celles d'un autre pressing", async () => {
      const transmise = await commande();
      const enCours = await commande();
      await receptionner(enCours.id, enCours.pieces);
      const deB = await commande(partB, clientB, chemiseB, 1);

      const tA = await tableauAtelier(db, pA);
      const ids = tA.map((c) => c.id);
      expect(ids).toContain(transmise.id);
      expect(ids).toContain(enCours.id);
      expect(ids).not.toContain(deB.id);
      expect(tA.find((c) => c.id === enCours.id)).toMatchObject({ statut: "en_traitement", etape: "etiquetage", articles: 3, reportee: false });

      const tB = await tableauAtelier(db, pB);
      expect(tB.map((c) => c.id)).toEqual([deB.id]);
    });

    it("la fiche d'une commande d'un autre pressing n'existe pas (IDOR)", async () => {
      const c = await commande();
      expect(await lireFicheAtelier(db, pA, c.id)).not.toBeNull();
      expect(await lireFicheAtelier(db, pB, c.id)).toBeNull();
      expect(await lireFicheAtelier(db, pA, "pas-un-uuid")).toBeNull();
      expect(await lireFicheAtelier(db, pA, "00000000-0000-4000-8000-000000000000")).toBeNull();
    });

    it("la fiche ne contient ni le client final ni les montants (minimisation)", async () => {
      const c = await commande();
      const f = (await lireFicheAtelier(db, pA, c.id))!;
      const texte = JSON.stringify(f);
      expect(Object.keys(f)).not.toEqual(expect.arrayContaining(["client"]));
      expect(texte).not.toMatch(/montant|telephone|21111111|Client 21111111/i);
      expect(f.pieces).toHaveLength(3);
    });
  });

  /* ---------- réception contradictoire ---------- */

  describe("réception", () => {
    it("enregistre conformes et écarts commentés, pièce par pièce", async () => {
      const c = await commande();
      const [p1, p2, p3] = c.pieces;
      const r = await transitionner(db, blanchA, c.id, {
        type: "receptionner",
        verdicts: { [p1]: "conforme", [p2]: "ecart", [p3]: "conforme" },
        commentaires: { [p2]: "Bouton manquant au poignet" },
      });
      expect(r).toMatchObject({ ok: true, statut: "en_traitement", etape: "etiquetage" });

      const f = (await lireFicheAtelier(db, pA, c.id))!;
      expect(f.reception).toHaveLength(3);
      expect(f.reception.find((x) => x.pieceId === p2)).toEqual({ pieceId: p2, verdict: "ecart", commentaire: "Bouton manquant au poignet" });
      expect(f.evenements.at(-1)).toMatchObject({ action: "receptionner", ecarts: 1 });

      // le partenaire propriétaire lit l'écart, pour prévenir son client ; un autre partenaire ne voit rien
      const vue = (await lireCommande(db, { id: partA1.id, pressingId: pA }, c.id))!;
      expect(vue.pieces.find((p) => p.id === p2)?.ecartReception).toBe("Bouton manquant au poignet");
      expect(vue.pieces.filter((p) => p.ecartReception === null)).toHaveLength(2);
      expect(await lireCommande(db, { id: partA2.id, pressingId: pA }, c.id)).toBeNull();
    });

    it("refuse un écart sans description, une vérification incomplète, et un autre rôle que l'atelier", async () => {
      const c = await commande();
      const [p1, p2, p3] = c.pieces;
      expect(await transitionner(db, blanchA, c.id, { type: "receptionner", verdicts: { [p1]: "ecart", [p2]: "conforme", [p3]: "conforme" } })).toMatchObject({
        ok: false,
        message: "Décrivez chaque écart constaté.",
      });
      expect(await transitionner(db, blanchA, c.id, { type: "receptionner", verdicts: { [p1]: "conforme" } })).toMatchObject({ ok: false });
      const tous = { type: "receptionner", verdicts: { [p1]: "conforme", [p2]: "conforme", [p3]: "conforme" } };
      expect(await transitionner(db, partA1, c.id, tous)).toMatchObject({ ok: false, message: "Votre profil ne permet pas cette action." });
      expect(await transitionner(db, gestA, c.id, tous)).toMatchObject({ ok: false });
      // l'atelier d'un autre pressing ne la trouve même pas
      expect(await transitionner(db, blanchB, c.id, tous)).toEqual({ ok: false, message: INTROUVABLE, champ: undefined });
      // rien n'a bougé
      const [{ statut }] = await db.select({ statut: schema.commandes.statut }).from(schema.commandes).where(eq(schema.commandes.id, c.id));
      expect(statut).toBe("transmise");
    });
  });

  /* ---------- report ---------- */

  it("le report de l'étiquetage exige un motif et se voit sur le tableau jusqu'à la validation", async () => {
    const c = await commande();
    await receptionner(c.id, c.pieces);
    expect(await transitionner(db, blanchA, c.id, { type: "reporter", motif: "  " })).toMatchObject({ ok: false });
    expect(await transitionner(db, blanchA, c.id, { type: "reporter", motif: "Étiquettes épuisées" })).toMatchObject({ ok: true, etape: "etiquetage" });
    expect((await tableauAtelier(db, pA)).find((x) => x.id === c.id)?.reportee).toBe(true);

    await transitionner(db, blanchA, c.id, { type: "valider_etape", etape: "etiquetage" });
    expect((await tableauAtelier(db, pA)).find((x) => x.id === c.id)).toMatchObject({ etape: "lavage", reportee: false });
    // plus de report possible après l'étiquetage
    expect(await transitionner(db, blanchA, c.id, { type: "reporter", motif: "trop tard" })).toMatchObject({ ok: false });
  });

  /* ---------- incidents ---------- */

  describe("incidents", () => {
    it("seul l'atelier déclare ; une commande d'un autre pressing est introuvable", async () => {
      const c = await commande();
      await receptionner(c.id, c.pieces);
      const saisie = { commandeId: c.id, type: "tache", description: "Auréole" };
      for (const a of [partA1, gestA]) {
        expect(await declarerIncident(db, a, saisie, null, stockage)).toMatchObject({ ok: false, message: "Les incidents sont enregistrés par l'atelier." });
      }
      expect(await declarerIncident(db, blanchB, saisie, null, stockage)).toMatchObject({ ok: false, message: INTROUVABLE });
    });

    it("refuse avant la réception et après la récupération : les articles sont alors chez le partenaire", async () => {
      const c = await commande();
      const avant = await declarerIncident(db, blanchA, { commandeId: c.id, type: "perdu", description: "x" }, null, stockage);
      expect(avant).toMatchObject({ ok: false, champ: "commandeId" });

      await receptionner(c.id, c.pieces);
      await avancerJusquA(c.id, "prete");
      expect(await declarerIncident(db, blanchA, { commandeId: c.id, type: "tache", description: "vue au rangement" }, null, stockage)).toMatchObject({ ok: true });
      await transitionner(db, partA1, c.id, { type: "recuperer", piecesVerifiees: c.pieces });
      expect(await declarerIncident(db, blanchA, { commandeId: c.id, type: "tache", description: "après" }, null, stockage)).toMatchObject({
        ok: false,
        champ: "commandeId",
      });
    });

    it("fige statut et étape de constat depuis la base, ignore les champs injectés, prévient le partenaire", async () => {
      const c = await commande();
      await receptionner(c.id, c.pieces);
      await transitionner(db, blanchA, c.id, { type: "valider_etape", etape: "etiquetage" }); // → lavage
      const r = await declarerIncident(
        db,
        blanchA,
        {
          commandeId: c.id,
          pieceId: c.pieces[1],
          type: "tache",
          description: "Auréole jaune après lavage",
          statutConstat: "transmise",
          etapeConstat: "rangement",
          statut: "indemnise",
          montantIndemnisation: 99999,
          declarePar: partA1.id,
        },
        null,
        stockage,
      );
      if (!r.ok) throw new Error(r.message);
      const [inc] = await db.select().from(schema.incidents).where(eq(schema.incidents.id, r.id));
      expect(inc).toMatchObject({
        statutConstat: "en_traitement",
        etapeConstat: "lavage",
        statut: "declare",
        montantIndemnisation: null,
        declarePar: blanchA.id,
        pieceId: c.pieces[1],
      });

      const notifs = await db.select().from(schema.notifications).where(eq(schema.notifications.destinataireId, partA1.id));
      expect(notifs.some((n) => n.titre === `Incident ${r.numero} sur ${c.numero}` && n.lien === `/partenaire/commandes/${c.id}`)).toBe(true);
    });

    it("refuse un article qui n'appartient pas à la commande", async () => {
      const c = await commande();
      const autre = await commande();
      await receptionner(c.id, c.pieces);
      expect(await declarerIncident(db, blanchA, { commandeId: c.id, pieceId: autre.pieces[0], type: "perdu", description: "x" }, null, stockage)).toMatchObject({
        ok: false,
        champ: "pieceId",
      });
    });

    it("numérote par pressing, sans doublon même en parallèle", async () => {
      const c = await commande();
      await receptionner(c.id, c.pieces);
      const r = await Promise.all(
        Array.from({ length: 6 }, (_, i) => declarerIncident(db, blanchA, { commandeId: c.id, type: "endommage", description: `n° ${i}` }, null, stockage)),
      );
      const numeros = r.map((x) => (x.ok ? x.numero : x.message));
      expect(new Set(numeros).size).toBe(6);
      expect(numeros.every((n) => /^INC-\d{3}$/.test(n))).toBe(true);

      const cB = await commande(partB, clientB, chemiseB, 1);
      await receptionner(cB.id, cB.pieces, blanchB);
      const rB = await declarerIncident(db, blanchB, { commandeId: cB.id, type: "tache", description: "B" }, null, stockage);
      expect(rB).toMatchObject({ ok: true, numero: "INC-001" });
    });

    it("photo : vérifiée par son contenu, rangée sous une clé aléatoire, visible seulement des ayants droit", async () => {
      const c = await commande();
      await receptionner(c.id, c.pieces);
      const avant = stockage.fichiers.size;

      const piege = await declarerIncident(db, blanchA, { commandeId: c.id, type: "tache", description: "html" }, HTML, stockage);
      expect(piege).toMatchObject({ ok: false, champ: "photo" });
      expect(stockage.fichiers.size).toBe(avant);
      const [{ n }] = await db.select({ n: count() }).from(schema.incidents).where(and(eq(schema.incidents.commandeId, c.id)));
      expect(n).toBe(0);

      const r = await declarerIncident(db, blanchA, { commandeId: c.id, type: "tache", description: "photo" }, JPEG, stockage);
      if (!r.ok) throw new Error(r.message);
      const cle = await clePhotoIncident(db, blanchA, r.id);
      expect(cle).toMatch(new RegExp(`^incidents/${pA}/[0-9a-f-]{36}\\.jpg$`));
      expect(stockage.fichiers.get(cle!)).toEqual(JPEG);

      expect(await clePhotoIncident(db, gestA, r.id)).toBe(cle);
      expect(await clePhotoIncident(db, partA1, r.id)).toBe(cle);
      expect(await clePhotoIncident(db, partA2, r.id)).toBeNull();
      expect(await clePhotoIncident(db, blanchB, r.id)).toBeNull();
      expect(await clePhotoIncident(db, partB, r.id)).toBeNull();

      // la clé ne sort jamais dans les lectures
      const liste = await incidentsDuPressing(db, pA);
      expect(JSON.stringify(liste)).not.toContain(cle!);
      expect(liste.find((i) => i.id === r.id)?.photo).toBe(true);
    });

    it("le partenaire ne lit que les incidents de ses commandes", async () => {
      const c = await commande();
      await receptionner(c.id, c.pieces);
      await declarerIncident(db, blanchA, { commandeId: c.id, type: "tache", description: "pour A1" }, null, stockage);
      expect(await incidentsDeCommande(db, partA1, c.id)).toHaveLength(1);
      expect(await incidentsDeCommande(db, partA2, c.id)).toEqual([]);
      expect(await incidentsDeCommande(db, partB, c.id)).toEqual([]);
      expect(await incidentsDeCommande(db, blanchB, c.id)).toEqual([]);
    });

    it("propose seulement les commandes au pressing, avec leurs articles", async () => {
      const transmise = await commande();
      const enCours = await commande();
      await receptionner(enCours.id, enCours.pieces);
      const liste = await commandesDeclarables(db, pA);
      expect(liste.map((x) => x.id)).toContain(enCours.id);
      expect(liste.map((x) => x.id)).not.toContain(transmise.id);
      expect(liste.find((x) => x.id === enCours.id)?.pieces.map((p) => p.id).sort()).toEqual([...enCours.pieces].sort());
      expect((await commandesDeclarables(db, pB)).some((x) => x.id === enCours.id)).toBe(false);
    });
  });

  /* ---------- remises ---------- */

  it("remises : prête en attente du partenaire, puis confirmée aujourd'hui après sa récupération", async () => {
    const c = await commande();
    await receptionner(c.id, c.pieces);
    await avancerJusquA(c.id, "prete");
    let r = await remisesAtelier(db, pA);
    expect(r.enAttente.map((x) => x.id)).toContain(c.id);
    expect((await remisesAtelier(db, pB)).enAttente.map((x) => x.id)).not.toContain(c.id);

    await transitionner(db, partA1, c.id, { type: "recuperer", piecesVerifiees: c.pieces });
    r = await remisesAtelier(db, pA);
    expect(r.enAttente.map((x) => x.id)).not.toContain(c.id);
    expect(r.confirmeesAujourdhui.find((x) => x.id === c.id)).toMatchObject({ numero: c.numero, articles: 3 });
  });
});
