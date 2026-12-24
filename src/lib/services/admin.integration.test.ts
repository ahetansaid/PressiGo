/**
 * Administration (étape 5c) sur une vraie base PostgreSQL (`<base>_test_admin`) :
 * comptes, mots de passe provisoires, suspension, catalogue, réglages, journal.
 */
import "dotenv/config";
import { verifyPassword } from "better-auth/crypto";
import { and, eq } from "drizzle-orm";
import type { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import * as schema from "@/db/schema";
import type { Acteur } from "@/domain/commande/machine";
import { ajouterJours, jourLocal } from "@/domain/dates";
import {
  ARTICLE_INTROUVABLE,
  changerActivationCompte,
  changerArticleActif,
  COMPTE_INTROUVABLE,
  creerArticle,
  creerCompteAdmin,
  lireJournal,
  lireReglages,
  listerCatalogue,
  listerComptes,
  marquerMotDePasseChange,
  modifierArticle,
  modifierCompte,
  modifierReglages,
  reinitialiserMotDePasse,
} from "./admin";
import { alertesDuPressing } from "./alertes";
import type { BaseDeDonnees } from "./base";
import { creerBaseDeTest, creerPersonne } from "./base-de-test";
import { creerClient, creerCommande } from "./commandes";
import { catalogueActif } from "./lectures-partenaire";

const URL_APP = process.env.DATABASE_URL;
const AUJ = jourLocal();
const MOTIF_MDP = /^[a-zA-Z2-9]{4}-[a-zA-Z2-9]{4}-[a-zA-Z2-9]{4}$/;

describe.skipIf(!URL_APP)("administration (base réelle)", { timeout: 180_000 }, () => {
  let pool: Pool;
  let db: BaseDeDonnees;
  let pA: string, pB: string;
  let adminA: Acteur, adminA2: Acteur, gestA: Acteur, partA: Acteur, adminB: Acteur, partB: Acteur;
  const periode = { du: ajouterJours(AUJ, -1), au: AUJ };

  beforeAll(async () => {
    ({ db, pool } = await creerBaseDeTest(URL_APP!, "admin"));
    [{ id: pA }, { id: pB }] = await db.insert(schema.pressings).values([{ nom: "Pressing A" }, { nom: "Pressing B" }]).returning({ id: schema.pressings.id });
    adminA = await creerPersonne(db, pA, "admin", "22000001");
    adminA2 = await creerPersonne(db, pA, "admin", "22000002");
    gestA = await creerPersonne(db, pA, "gestionnaire", "22000003");
    partA = await creerPersonne(db, pA, "partenaire", "22000004");
    adminB = await creerPersonne(db, pB, "admin", "22000005");
    partB = await creerPersonne(db, pB, "partenaire", "22000006");
  }, 300_000);

  afterAll(async () => {
    await pool?.end();
  });

  async function hacheDe(userId: string) {
    const [c] = await db.select({ h: schema.comptesAuth.password }).from(schema.comptesAuth).where(eq(schema.comptesAuth.userId, userId));
    return c?.h ?? "";
  }
  async function ouvrirSession(userId: string) {
    await db.insert(schema.sessions).values({ userId, token: crypto.randomUUID(), expiresAt: new Date(Date.now() + 3_600_000) });
  }
  async function sessionsDe(userId: string) {
    return (await db.select().from(schema.sessions).where(eq(schema.sessions.userId, userId))).length;
  }

  /* ---------- comptes ---------- */

  it("crée un compte avec un mot de passe provisoire valable, à changer, jamais journalisé", async () => {
    const r = await creerCompteAdmin(db, adminA, { nom: "  Bernadette Zinsou ", telephone: "01 97 11 22 33", role: "partenaire", zone: "Akpakpa" });
    expect(r).toMatchObject({ ok: true, nom: "Bernadette Zinsou" });
    if (!r.ok) return;
    expect(r.motDePasse).toMatch(MOTIF_MDP);
    const [u] = await db.select().from(schema.utilisateurs).where(eq(schema.utilisateurs.id, r.id));
    expect(u).toMatchObject({ pressingId: pA, telephone: "+2290197112233", role: "partenaire", zone: "Akpakpa", motDePasseAChanger: true, actif: true });
    expect(await verifyPassword({ hash: await hacheDe(r.id), password: r.motDePasse })).toBe(true);
    const journal = await db.select().from(schema.journalAudit).where(eq(schema.journalAudit.objetId, r.id));
    expect(journal.map((j) => j.action)).toEqual(["compte.creer"]);
    expect(JSON.stringify(journal)).not.toContain(r.motDePasse);
    // deux mots de passe provisoires ne se répètent pas
    const r2 = await creerCompteAdmin(db, adminA, { nom: "Kévin Adjovi", telephone: "0197112244", role: "blanchisseur", zone: "ignorée" });
    expect(r2.ok && r2.motDePasse !== r.motDePasse).toBe(true);
    if (r2.ok) expect((await db.select({ z: schema.utilisateurs.zone }).from(schema.utilisateurs).where(eq(schema.utilisateurs.id, r2.id)))[0].z).toBeNull();
  });

  it("refuse une saisie de compte invalide, un numéro déjà pris (même dans un autre pressing) et un autre rôle", async () => {
    const base = { nom: "Test", telephone: "01 97 55 66 77", role: "gestionnaire" };
    expect(await creerCompteAdmin(db, adminA, { ...base, telephone: "97 55 66" })).toMatchObject({ ok: false, champ: "telephone" });
    expect(await creerCompteAdmin(db, adminA, { ...base, nom: " " })).toMatchObject({ ok: false, champ: "nom" });
    expect(await creerCompteAdmin(db, adminA, { ...base, role: "superadmin" })).toMatchObject({ ok: false, champ: "role" });
    // numéro du partenaire du pressing B
    expect(await creerCompteAdmin(db, adminA, { ...base, telephone: "01 22 00 00 06".replace(/ /g, "") })).toMatchObject({ ok: false });
    const pris = await creerCompteAdmin(db, adminA, { ...base, telephone: "+2290197112233" });
    expect(pris).toMatchObject({ ok: false, champ: "telephone" });
    for (const a of [gestA, partA]) expect((await creerCompteAdmin(db, a, base)).ok).toBe(false);
  });

  it("deux créations simultanées du même numéro : une seule passe", async () => {
    const saisie = { nom: "Doublon", telephone: "01 97 99 88 77", role: "blanchisseur" };
    const [x, y] = await Promise.all([creerCompteAdmin(db, adminA, saisie), creerCompteAdmin(db, adminA, saisie)]);
    expect([x.ok, y.ok].filter(Boolean)).toHaveLength(1);
    expect([x, y].find((r) => !r.ok)).toMatchObject({ champ: "telephone" });
  });

  it("modifie un compte de son pressing, l'e-mail technique suit le numéro ; rien hors du pressing", async () => {
    const r = await modifierCompte(db, adminA, partA.id, { nom: "Partenaire Renommé", telephone: "01 97 00 00 44", zone: "Cotonou centre" });
    expect(r).toMatchObject({ ok: true });
    const [u] = await db.select().from(schema.utilisateurs).where(eq(schema.utilisateurs.id, partA.id));
    expect(u).toMatchObject({ nom: "Partenaire Renommé", telephone: "+2290197000044", email: "2290197000044@comptes.pressigo.invalid", zone: "Cotonou centre" });
    expect(await modifierCompte(db, adminA, partA.id, { nom: "X Y", telephone: "+2290197112233" })).toMatchObject({ ok: false, champ: "telephone" });
    const autre = await modifierCompte(db, adminA, partB.id, { nom: "Piraté", telephone: "0197000099" });
    expect(autre).toEqual({ ok: false, message: COMPTE_INTROUVABLE });
    expect(await modifierCompte(db, adminA, "pas-un-uuid", { nom: "X Y", telephone: "0197000099" })).toEqual(autre);
    expect((await db.select({ n: schema.utilisateurs.nom }).from(schema.utilisateurs).where(eq(schema.utilisateurs.id, partB.id)))[0].n).not.toBe("Piraté");
  });

  it("suspendre ferme les sessions ; jamais soi-même, jamais le dernier administrateur", async () => {
    await ouvrirSession(gestA.id);
    await ouvrirSession(gestA.id);
    expect(await changerActivationCompte(db, adminA, gestA.id, false)).toMatchObject({ ok: true, actif: false });
    expect(await sessionsDe(gestA.id)).toBe(0);
    expect(await changerActivationCompte(db, adminA, gestA.id, false)).toMatchObject({ ok: false });
    expect(await changerActivationCompte(db, adminA, gestA.id, true)).toMatchObject({ ok: true, actif: true });

    expect(await changerActivationCompte(db, adminA, adminA.id, false)).toMatchObject({ ok: false });
    expect(await changerActivationCompte(db, adminA, partB.id, false)).toEqual({ ok: false, message: COMPTE_INTROUVABLE });
    expect((await changerActivationCompte(db, gestA, partA.id, false)).ok).toBe(false);

    // deux administrateurs qui se suspendent l'un l'autre en même temps : il en reste un
    const [x, y] = await Promise.all([changerActivationCompte(db, adminA, adminA2.id, false), changerActivationCompte(db, adminA2, adminA.id, false)]);
    expect([x.ok, y.ok].filter(Boolean)).toHaveLength(1);
    const actifs = await db
      .select()
      .from(schema.utilisateurs)
      .where(and(eq(schema.utilisateurs.pressingId, pA), eq(schema.utilisateurs.role, "admin"), eq(schema.utilisateurs.actif, true)));
    expect(actifs).toHaveLength(1);
    // on remet les deux en service pour la suite
    const restant = actifs[0].id === adminA.id ? adminA : adminA2;
    const suspendu = restant === adminA ? adminA2 : adminA;
    expect((await changerActivationCompte(db, restant, suspendu.id, true)).ok).toBe(true);
  });

  it("réinitialise un mot de passe : ancien refusé, nouveau valable, sessions fermées, changement exigé", async () => {
    const avant = await hacheDe(partA.id);
    await ouvrirSession(partA.id);
    const r = await reinitialiserMotDePasse(db, adminA, partA.id);
    expect(r).toMatchObject({ ok: true });
    if (!r.ok) return;
    expect(r.motDePasse).toMatch(MOTIF_MDP);
    const apres = await hacheDe(partA.id);
    expect(apres).not.toBe(avant);
    expect(await verifyPassword({ hash: apres, password: r.motDePasse })).toBe(true);
    expect(await sessionsDe(partA.id)).toBe(0);
    expect((await db.select({ f: schema.utilisateurs.motDePasseAChanger }).from(schema.utilisateurs).where(eq(schema.utilisateurs.id, partA.id)))[0].f).toBe(true);
    expect(JSON.stringify(await db.select().from(schema.journalAudit).where(eq(schema.journalAudit.objetId, partA.id)))).not.toContain(r.motDePasse);

    expect(await reinitialiserMotDePasse(db, adminA, adminA.id)).toMatchObject({ ok: false });
    const hacheB = await hacheDe(partB.id);
    expect(await reinitialiserMotDePasse(db, adminA, partB.id)).toEqual({ ok: false, message: COMPTE_INTROUVABLE });
    expect(await hacheDe(partB.id)).toBe(hacheB);
    expect((await db.select({ f: schema.utilisateurs.motDePasseAChanger }).from(schema.utilisateurs).where(eq(schema.utilisateurs.id, partB.id)))[0].f).toBe(false);
    expect((await reinitialiserMotDePasse(db, gestA, partA.id)).ok).toBe(false);

    await marquerMotDePasseChange(db, partA);
    expect((await db.select({ f: schema.utilisateurs.motDePasseAChanger }).from(schema.utilisateurs).where(eq(schema.utilisateurs.id, partA.id)))[0].f).toBe(false);
  });

  it("liste les comptes du seul pressing, avec la dernière connexion", async () => {
    await ouvrirSession(partA.id);
    const comptes = await listerComptes(db, pA);
    expect(comptes.every((c) => c.id !== partB.id && c.id !== adminB.id)).toBe(true);
    expect(comptes.find((c) => c.id === partA.id)?.derniereConnexion).toBeInstanceOf(Date);
    expect(comptes.find((c) => c.id === gestA.id)?.derniereConnexion).toBeNull();
  });

  /* ---------- catalogue ---------- */

  it("gère le catalogue : code normalisé, doublon refusé, prix incohérents refusés, prix des commandes passées intacts", async () => {
    const c = await creerArticle(db, adminA, { code: " costume 2p ", nom: "Costume deux pièces", prixClient: "3 500", prixPressing: "2500" });
    expect(c).toMatchObject({ ok: true });
    if (!c.ok) return;
    const [art] = await db.select().from(schema.articlesCatalogue).where(eq(schema.articlesCatalogue.id, c.id));
    expect(art).toMatchObject({ code: "COSTUME_2P", prixClient: 3500, prixPressing: 2500, pressingId: pA });

    expect(await creerArticle(db, adminA, { code: "COSTUME_2P", nom: "Autre", prixClient: "100", prixPressing: "50" })).toMatchObject({ ok: false, champ: "code" });
    expect(await creerArticle(db, adminA, { code: "ROBE", nom: "Robe", prixClient: "1000", prixPressing: "1500" })).toMatchObject({ ok: false, champ: "prixPressing" });
    expect(await creerArticle(db, adminA, { code: "é!", nom: "Robe", prixClient: "1000", prixPressing: "500" })).toMatchObject({ ok: false, champ: "code" });
    // le même code est libre dans un autre pressing
    expect((await creerArticle(db, adminB, { code: "COSTUME_2P", nom: "Costume", prixClient: "3000", prixPressing: "2000" })).ok).toBe(true);
    expect((await creerArticle(db, gestA, { code: "X1", nom: "Interdit", prixClient: "10", prixPressing: "5" })).ok).toBe(false);

    // une commande au prix actuel, puis hausse des prix
    const cl = await creerClient(db, partA, { nom: "Client A", telephone: "0198123456" });
    if (!cl.ok) throw new Error(cl.message);
    const cmd = await creerCommande(db, partA, { clientId: cl.client.id, articles: [{ articleId: c.id, quantite: 2 }], datePromise: ajouterJours(AUJ, 2) }, AUJ);
    if (!cmd.ok) throw new Error(cmd.message);
    expect(await modifierArticle(db, adminA, c.id, { code: "COSTUME_2P", nom: "Costume deux pièces", prixClient: "4000", prixPressing: "3000" })).toMatchObject({ ok: true });
    const [ligne] = await db.select().from(schema.lignesCommande).where(eq(schema.lignesCommande.commandeId, cmd.id));
    expect(ligne).toMatchObject({ prixClientUnitaire: 3500, prixPressingUnitaire: 2500 });
    const [j] = await db.select().from(schema.journalAudit).where(and(eq(schema.journalAudit.objetId, c.id), eq(schema.journalAudit.action, "catalogue.modifier")));
    expect(j.details).toMatchObject({ changes: { prixClient: { avant: 3500, apres: 4000 }, prixPressing: { avant: 2500, apres: 3000 } } });

    // retiré : absent des nouvelles commandes, présent dans la liste d'administration
    expect(await changerArticleActif(db, adminA, c.id, false)).toMatchObject({ ok: true, actif: false });
    expect((await catalogueActif(db, pA)).some((a) => a.id === c.id)).toBe(false);
    const refusee = await creerCommande(db, partA, { clientId: cl.client.id, articles: [{ articleId: c.id, quantite: 1 }], datePromise: ajouterJours(AUJ, 2) }, AUJ);
    expect(refusee.ok).toBe(false);
    const liste = await listerCatalogue(db, pA);
    expect(liste.find((a) => a.id === c.id)).toMatchObject({ actif: false, utilisations: 1 });
    expect(await changerArticleActif(db, adminA, c.id, true)).toMatchObject({ ok: true, actif: true });

    // autre pressing : même réponse qu'inexistant
    const autre = await modifierArticle(db, adminB, c.id, { code: "PIRATE", nom: "Piraté", prixClient: "1", prixPressing: "1" });
    expect(autre).toEqual({ ok: false, message: ARTICLE_INTROUVABLE });
    expect(await changerArticleActif(db, adminB, c.id, false)).toEqual(autre);
  });

  /* ---------- réglages ---------- */

  it("modifie les réglages, refuse les valeurs hors bornes, et les alertes suivent le nouveau délai", async () => {
    const saisie = { nom: "Pressing A — Akpakpa", telephone: "01 21 30 40 50", adresse: "Rue 12, Akpakpa", seuilSoldePartenaire: "50 000", delaiEtapeBloqueeHeures: "12", delaiStandardHeures: "36" };
    expect(await modifierReglages(db, adminA, saisie)).toEqual({ ok: true });
    expect(await lireReglages(db, pA)).toEqual({
      nom: "Pressing A — Akpakpa",
      telephone: "+2290121304050",
      adresse: "Rue 12, Akpakpa",
      seuilSoldePartenaire: 50000,
      delaiEtapeBloqueeHeures: 12,
      delaiStandardHeures: 36,
    });
    expect((await alertesDuPressing(db, pA)).delaiEtapeBloqueeHeures).toBe(12);
    expect((await lireReglages(db, pB)).nom).toBe("Pressing B");

    expect(await modifierReglages(db, adminA, { ...saisie, delaiEtapeBloqueeHeures: "0" })).toMatchObject({ ok: false, champ: "delaiEtapeBloqueeHeures" });
    expect(await modifierReglages(db, adminA, { ...saisie, delaiStandardHeures: "800" })).toMatchObject({ ok: false, champ: "delaiStandardHeures" });
    expect(await modifierReglages(db, adminA, { ...saisie, telephone: "12" })).toMatchObject({ ok: false, champ: "telephone" });
    expect(await modifierReglages(db, adminA, { ...saisie, telephone: "" })).toEqual({ ok: true });
    expect((await lireReglages(db, pA)).telephone).toBeNull();
    expect((await modifierReglages(db, gestA, saisie)).ok).toBe(false);
  });

  /* ---------- journal ---------- */

  it("lit le journal du seul pressing, filtré par famille, auteur et période, par pages", async () => {
    const tout = await lireJournal(db, pA, { periode, page: 1 });
    expect(tout.entrees.length).toBeGreaterThan(5);
    expect(tout.entrees.every((e) => e.auteur !== null)).toBe(true);
    // du plus récent au plus ancien
    const dates = tout.entrees.map((e) => e.creeLe.getTime());
    expect([...dates].sort((a, b) => b - a)).toEqual(dates);

    const comptes = await lireJournal(db, pA, { famille: "compte", periode, page: 1 });
    expect(comptes.entrees.length).toBeGreaterThan(0);
    expect(comptes.entrees.every((e) => e.action.startsWith("compte."))).toBe(true);

    const deB = await lireJournal(db, pA, { auteurId: adminB.id, periode, page: 1 });
    expect(deB.entrees).toHaveLength(0);
    const parA2 = await lireJournal(db, pA, { auteurId: adminA2.id, periode, page: 1 });
    expect(parA2.entrees.every((e) => e.auteur === parA2.entrees[0]?.auteur)).toBe(true);

    const hier = await lireJournal(db, pA, { periode: { du: ajouterJours(AUJ, -10), au: ajouterJours(AUJ, -5) }, page: 1 });
    expect(hier.entrees).toHaveLength(0);

    const journalB = await lireJournal(db, pB, { periode, page: 1 });
    expect(journalB.entrees.every((e) => e.action === "catalogue.creer")).toBe(true);

    // pagination : 60 entrées fabriquées → 50 + 10
    await db.insert(schema.journalAudit).values(
      Array.from({ length: 60 }, (_, i) => ({ pressingId: pB, auteurId: adminB.id, action: "reglages.modifier", objetType: "pressing", objetId: pB, details: { i } })),
    );
    const p1 = await lireJournal(db, pB, { famille: "reglages", periode, page: 1 });
    const p2 = await lireJournal(db, pB, { famille: "reglages", periode, page: 2 });
    expect([p1.entrees.length, p1.suivante, p2.entrees.length, p2.suivante]).toEqual([50, true, 10, false]);
    expect(new Set([...p1.entrees, ...p2.entrees].map((e) => e.id)).size).toBe(60);
  });
});
