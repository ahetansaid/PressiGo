/**
 * Administration d'un pressing : comptes, catalogue, réglages, journal d'activité.
 *
 * - Réservé au rôle admin, toujours dans SON pressing : un identifiant d'un autre pressing répond
 *   comme un identifiant inexistant.
 * - Un mot de passe provisoire n'est jamais journalisé ni stocké en clair ; il est rendu une fois
 *   à l'administrateur, et la personne doit le changer avant tout accès (motDePasseAChanger).
 * - Suspendre un compte ou réinitialiser son mot de passe ferme ses sessions ouvertes.
 * - L'administrateur ne peut ni se suspendre ni se réinitialiser lui-même, et le pressing garde
 *   toujours au moins un administrateur actif.
 */
import { hashPassword } from "better-auth/crypto";
import { and, asc, desc, eq, gte, like, lt, ne, sql, type SQL } from "drizzle-orm";
import { z } from "zod";
import * as schema from "@/db/schema";
import {
  articleSchema,
  genererMotDePasseProvisoire,
  modificationCompteSchema,
  nouveauCompteSchema,
  reglagesSchema,
  type FamilleJournal,
} from "@/domain/admin";
import type { Acteur, Role } from "@/domain/commande/machine";
import { ajouterJours, debutJourLocal } from "@/domain/dates";
import type { Periode } from "@/domain/finances";
import { emailTechnique } from "@/lib/comptes";
import { colonneExterieure, journaliser, refus, type BaseDeDonnees, type Executeur, type Refus } from "./base";

export const COMPTE_INTROUVABLE = "Compte introuvable.";
export const ARTICLE_INTROUVABLE = "Article introuvable.";
const RESERVE = "Cette action est réservée à l'administrateur.";
const NUMERO_PRIS = "Ce numéro est déjà utilisé par un autre compte. Vérifiez-le, ou retrouvez la personne dans la liste.";
const CODE_PRIS = "Ce code est déjà utilisé par un autre article du catalogue.";

function premierProbleme(e: z.ZodError): Refus {
  const i = e.issues[0];
  return refus(i?.message ?? "Saisie invalide.", typeof i?.path[0] === "string" ? i.path[0] : undefined);
}

/** Violation d'unicité PostgreSQL (23505), y compris enveloppée par Drizzle. */
function estDoublon(e: unknown): boolean {
  const code = (e as { code?: string; cause?: { code?: string } })?.code ?? (e as { cause?: { code?: string } })?.cause?.code;
  return code === "23505";
}

/* ======================================================================
 * Comptes
 * ==================================================================== */

export type Compte = {
  id: string;
  nom: string;
  telephone: string;
  role: Role;
  zone: string | null;
  actif: boolean;
  motDePasseAChanger: boolean;
  creeLe: Date;
  derniereConnexion: Date | null;
};

export async function listerComptes(db: BaseDeDonnees, pressingId: string): Promise<Compte[]> {
  const lignes = await db
    .select({
      id: schema.utilisateurs.id,
      nom: schema.utilisateurs.nom,
      telephone: schema.utilisateurs.telephone,
      role: schema.utilisateurs.role,
      zone: schema.utilisateurs.zone,
      actif: schema.utilisateurs.actif,
      motDePasseAChanger: schema.utilisateurs.motDePasseAChanger,
      creeLe: schema.utilisateurs.creeLe,
      derniereConnexion: sql<Date | null>`(select max(${schema.sessions.createdAt}) from ${schema.sessions} where ${schema.sessions.userId} = ${colonneExterieure(schema.utilisateurs.id)})`,
    })
    .from(schema.utilisateurs)
    .where(eq(schema.utilisateurs.pressingId, pressingId))
    .orderBy(asc(schema.utilisateurs.role), asc(schema.utilisateurs.nom));
  return lignes.map((l) => ({ ...l, derniereConnexion: l.derniereConnexion ? new Date(l.derniereConnexion) : null }));
}

async function compteDuPressing(ex: Executeur, pressingId: string, id: string, verrou = false) {
  if (!z.uuid().safeParse(id).success) return null;
  const q = ex
    .select({
      id: schema.utilisateurs.id,
      nom: schema.utilisateurs.nom,
      telephone: schema.utilisateurs.telephone,
      zone: schema.utilisateurs.zone,
      role: schema.utilisateurs.role,
      actif: schema.utilisateurs.actif,
    })
    .from(schema.utilisateurs)
    .where(and(eq(schema.utilisateurs.id, id), eq(schema.utilisateurs.pressingId, pressingId)));
  const [c] = verrou ? await q.for("update") : await q.limit(1);
  return c ?? null;
}

async function numeroPris(ex: Executeur, telephone: string, sauf?: string): Promise<boolean> {
  const conditions: SQL[] = [eq(schema.utilisateurs.telephone, telephone)];
  if (sauf) conditions.push(ne(schema.utilisateurs.id, sauf));
  const [x] = await ex.select({ id: schema.utilisateurs.id }).from(schema.utilisateurs).where(and(...conditions)).limit(1);
  return !!x;
}

async function fermerSessions(ex: Executeur, utilisateurId: string): Promise<void> {
  await ex.delete(schema.sessions).where(eq(schema.sessions.userId, utilisateurId));
}

/** Crée un compte avec un mot de passe provisoire, rendu une seule fois. */
export async function creerCompteAdmin(
  db: BaseDeDonnees,
  acteur: Acteur,
  brut: unknown,
): Promise<{ ok: true; id: string; nom: string; motDePasse: string } | Refus> {
  if (acteur.role !== "admin") return refus(RESERVE);
  const s = nouveauCompteSchema.safeParse(brut);
  if (!s.success) return premierProbleme(s.error);
  const c = s.data;
  if (await numeroPris(db, c.telephone)) return refus(NUMERO_PRIS, "telephone");

  const motDePasse = genererMotDePasseProvisoire();
  const hache = await hashPassword(motDePasse);
  try {
    return await db.transaction(async (tx) => {
      const [u] = await tx
        .insert(schema.utilisateurs)
        .values({
          pressingId: acteur.pressingId,
          nom: c.nom,
          telephone: c.telephone,
          email: emailTechnique(c.telephone),
          role: c.role,
          zone: c.role === "partenaire" ? c.zone : null,
          motDePasseAChanger: true,
        })
        .returning({ id: schema.utilisateurs.id });
      await tx.insert(schema.comptesAuth).values({ accountId: u.id, providerId: "credential", userId: u.id, password: hache });
      await journaliser(tx, acteur, "compte.creer", "utilisateur", u.id, { nom: c.nom, role: c.role });
      return { ok: true as const, id: u.id, nom: c.nom, motDePasse };
    });
  } catch (e) {
    // deux créations simultanées du même numéro : l'index unique tranche
    if (estDoublon(e)) return refus(NUMERO_PRIS, "telephone");
    throw e;
  }
}

export async function modifierCompte(db: BaseDeDonnees, acteur: Acteur, id: string, brut: unknown): Promise<{ ok: true; nom: string } | Refus> {
  if (acteur.role !== "admin") return refus(RESERVE);
  const s = modificationCompteSchema.safeParse(brut);
  if (!s.success) return premierProbleme(s.error);
  const m = s.data;
  try {
    return await db.transaction(async (tx) => {
      const avant = await compteDuPressing(tx, acteur.pressingId, id, true);
      if (!avant) return refus(COMPTE_INTROUVABLE);
      if (m.telephone !== avant.telephone && (await numeroPris(tx, m.telephone, avant.id))) return refus(NUMERO_PRIS, "telephone");
      const zone = avant.role === "partenaire" ? m.zone : null;
      await tx
        .update(schema.utilisateurs)
        .set({
          nom: m.nom,
          telephone: m.telephone,
          zone,
          // l'e-mail technique suit le numéro (il n'est jamais montré, mais doit rester unique)
          ...(m.telephone !== avant.telephone ? { email: emailTechnique(m.telephone) } : {}),
        })
        .where(eq(schema.utilisateurs.id, avant.id));
      const changes = Object.fromEntries(
        (["nom", "telephone", "zone"] as const).filter((k) => (k === "zone" ? zone : m[k]) !== avant[k]).map((k) => [k, { avant: avant[k], apres: k === "zone" ? zone : m[k] }]),
      );
      await journaliser(tx, acteur, "compte.modifier", "utilisateur", avant.id, { nom: m.nom, changes });
      return { ok: true as const, nom: m.nom };
    });
  } catch (e) {
    if (estDoublon(e)) return refus(NUMERO_PRIS, "telephone");
    throw e;
  }
}

/** Suspend ou réactive un compte. Suspendre ferme toutes ses sessions sur-le-champ. */
export async function changerActivationCompte(
  db: BaseDeDonnees,
  acteur: Acteur,
  id: string,
  actif: boolean,
): Promise<{ ok: true; nom: string; actif: boolean } | Refus> {
  if (acteur.role !== "admin") return refus(RESERVE);
  if (id === acteur.id && !actif) return refus("Vous ne pouvez pas suspendre votre propre compte.");
  return db.transaction(async (tx) => {
    // sérialise les suspensions d'administrateurs du pressing (garde « au moins un admin actif »)
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`admins:${acteur.pressingId}`}))`);
    const c = await compteDuPressing(tx, acteur.pressingId, id, true);
    if (!c) return refus(COMPTE_INTROUVABLE);
    if (c.actif === actif) return refus(actif ? `Le compte de ${c.nom} est déjà actif.` : `Le compte de ${c.nom} est déjà suspendu.`);
    if (!actif && c.role === "admin") {
      const [{ n }] = await tx
        .select({ n: sql<number>`count(*)::int` })
        .from(schema.utilisateurs)
        .where(and(eq(schema.utilisateurs.pressingId, acteur.pressingId), eq(schema.utilisateurs.role, "admin"), eq(schema.utilisateurs.actif, true)));
      if (Number(n) <= 1) return refus("C'est le dernier administrateur actif : créez-en un autre avant de suspendre celui-ci.");
    }
    await tx.update(schema.utilisateurs).set({ actif }).where(eq(schema.utilisateurs.id, c.id));
    if (!actif) await fermerSessions(tx, c.id);
    await journaliser(tx, acteur, actif ? "compte.reactiver" : "compte.suspendre", "utilisateur", c.id, { nom: c.nom, role: c.role });
    return { ok: true as const, nom: c.nom, actif };
  });
}

/** Nouveau mot de passe provisoire : sessions fermées, changement exigé à la prochaine connexion. */
export async function reinitialiserMotDePasse(
  db: BaseDeDonnees,
  acteur: Acteur,
  id: string,
): Promise<{ ok: true; nom: string; motDePasse: string } | Refus> {
  if (acteur.role !== "admin") return refus(RESERVE);
  if (id === acteur.id) return refus("Pour votre propre compte, utilisez « Changer mon mot de passe ».");
  const motDePasse = genererMotDePasseProvisoire();
  const hache = await hashPassword(motDePasse);
  return db.transaction(async (tx) => {
    const c = await compteDuPressing(tx, acteur.pressingId, id, true);
    if (!c) return refus(COMPTE_INTROUVABLE);
    const maj = await tx
      .update(schema.comptesAuth)
      .set({ password: hache })
      .where(and(eq(schema.comptesAuth.userId, c.id), eq(schema.comptesAuth.providerId, "credential")))
      .returning({ id: schema.comptesAuth.id });
    if (maj.length === 0) await tx.insert(schema.comptesAuth).values({ accountId: c.id, providerId: "credential", userId: c.id, password: hache });
    await tx.update(schema.utilisateurs).set({ motDePasseAChanger: true }).where(eq(schema.utilisateurs.id, c.id));
    await fermerSessions(tx, c.id);
    await journaliser(tx, acteur, "compte.reinitialiser", "utilisateur", c.id, { nom: c.nom });
    return { ok: true as const, nom: c.nom, motDePasse };
  });
}

/** Après un changement réussi par la personne elle-même (vérifié par Better Auth). */
export async function marquerMotDePasseChange(db: BaseDeDonnees, acteur: Acteur): Promise<void> {
  await db.transaction(async (tx) => {
    await tx.update(schema.utilisateurs).set({ motDePasseAChanger: false }).where(eq(schema.utilisateurs.id, acteur.id));
    await journaliser(tx, acteur, "compte.changer_mot_de_passe", "utilisateur", acteur.id);
  });
}

/* ======================================================================
 * Catalogue
 * ==================================================================== */

export type ArticleCatalogue = {
  id: string;
  code: string;
  nom: string;
  prixClient: number;
  prixPressing: number;
  actif: boolean;
  modifieLe: Date;
  utilisations: number;
};

export async function listerCatalogue(db: BaseDeDonnees, pressingId: string): Promise<ArticleCatalogue[]> {
  const lignes = await db
    .select({
      id: schema.articlesCatalogue.id,
      code: schema.articlesCatalogue.code,
      nom: schema.articlesCatalogue.nom,
      prixClient: schema.articlesCatalogue.prixClient,
      prixPressing: schema.articlesCatalogue.prixPressing,
      actif: schema.articlesCatalogue.actif,
      modifieLe: schema.articlesCatalogue.modifieLe,
      utilisations: sql<number>`(select count(*)::int from ${schema.lignesCommande} where ${schema.lignesCommande.articleId} = ${colonneExterieure(schema.articlesCatalogue.id)})`,
    })
    .from(schema.articlesCatalogue)
    .where(eq(schema.articlesCatalogue.pressingId, pressingId))
    .orderBy(desc(schema.articlesCatalogue.actif), asc(schema.articlesCatalogue.nom));
  return lignes.map((l) => ({ ...l, utilisations: Number(l.utilisations) }));
}

export async function creerArticle(db: BaseDeDonnees, acteur: Acteur, brut: unknown): Promise<{ ok: true; id: string; nom: string } | Refus> {
  if (acteur.role !== "admin") return refus(RESERVE);
  const s = articleSchema.safeParse(brut);
  if (!s.success) return premierProbleme(s.error);
  const a = s.data;
  try {
    return await db.transaction(async (tx) => {
      const [l] = await tx
        .insert(schema.articlesCatalogue)
        .values({ pressingId: acteur.pressingId, ...a })
        .returning({ id: schema.articlesCatalogue.id });
      await journaliser(tx, acteur, "catalogue.creer", "article", l.id, { ...a });
      return { ok: true as const, id: l.id, nom: a.nom };
    });
  } catch (e) {
    if (estDoublon(e)) return refus(CODE_PRIS, "code");
    throw e;
  }
}

/** Les commandes déjà prises gardent leurs prix (instantané sur chaque ligne) : seules les nouvelles changent. */
export async function modifierArticle(db: BaseDeDonnees, acteur: Acteur, id: string, brut: unknown): Promise<{ ok: true; nom: string } | Refus> {
  if (acteur.role !== "admin") return refus(RESERVE);
  if (!z.uuid().safeParse(id).success) return refus(ARTICLE_INTROUVABLE);
  const s = articleSchema.safeParse(brut);
  if (!s.success) return premierProbleme(s.error);
  const a = s.data;
  try {
    return await db.transaction(async (tx) => {
      const [avant] = await tx
        .select()
        .from(schema.articlesCatalogue)
        .where(and(eq(schema.articlesCatalogue.id, id), eq(schema.articlesCatalogue.pressingId, acteur.pressingId)))
        .for("update");
      if (!avant) return refus(ARTICLE_INTROUVABLE);
      await tx
        .update(schema.articlesCatalogue)
        .set({ ...a, modifieLe: new Date() })
        .where(eq(schema.articlesCatalogue.id, avant.id));
      const changes = Object.fromEntries(
        (["code", "nom", "prixClient", "prixPressing"] as const).filter((k) => avant[k] !== a[k]).map((k) => [k, { avant: avant[k], apres: a[k] }]),
      );
      await journaliser(tx, acteur, "catalogue.modifier", "article", avant.id, { nom: a.nom, changes });
      return { ok: true as const, nom: a.nom };
    });
  } catch (e) {
    if (estDoublon(e)) return refus(CODE_PRIS, "code");
    throw e;
  }
}

/** Retirer un article le masque des nouvelles commandes ; l'historique le garde. */
export async function changerArticleActif(
  db: BaseDeDonnees,
  acteur: Acteur,
  id: string,
  actif: boolean,
): Promise<{ ok: true; nom: string; actif: boolean } | Refus> {
  if (acteur.role !== "admin") return refus(RESERVE);
  if (!z.uuid().safeParse(id).success) return refus(ARTICLE_INTROUVABLE);
  return db.transaction(async (tx) => {
    const [a] = await tx
      .select({ id: schema.articlesCatalogue.id, nom: schema.articlesCatalogue.nom, actif: schema.articlesCatalogue.actif })
      .from(schema.articlesCatalogue)
      .where(and(eq(schema.articlesCatalogue.id, id), eq(schema.articlesCatalogue.pressingId, acteur.pressingId)))
      .for("update");
    if (!a) return refus(ARTICLE_INTROUVABLE);
    if (a.actif === actif) return refus(actif ? `« ${a.nom} » est déjà au catalogue.` : `« ${a.nom} » est déjà retiré du catalogue.`);
    await tx.update(schema.articlesCatalogue).set({ actif, modifieLe: new Date() }).where(eq(schema.articlesCatalogue.id, a.id));
    await journaliser(tx, acteur, actif ? "catalogue.remettre" : "catalogue.retirer", "article", a.id, { nom: a.nom });
    return { ok: true as const, nom: a.nom, actif };
  });
}

/* ======================================================================
 * Réglages du pressing
 * ==================================================================== */

export type Reglages = {
  nom: string;
  telephone: string | null;
  adresse: string | null;
  seuilSoldePartenaire: number;
  delaiEtapeBloqueeHeures: number;
  delaiStandardHeures: number;
};

export async function lireReglages(db: BaseDeDonnees, pressingId: string): Promise<Reglages> {
  const [r] = await db
    .select({
      nom: schema.pressings.nom,
      telephone: schema.pressings.telephone,
      adresse: schema.pressings.adresse,
      seuilSoldePartenaire: schema.pressings.seuilSoldePartenaire,
      delaiEtapeBloqueeHeures: schema.pressings.delaiEtapeBloqueeHeures,
      delaiStandardHeures: schema.pressings.delaiStandardHeures,
    })
    .from(schema.pressings)
    .where(eq(schema.pressings.id, pressingId))
    .limit(1);
  return r;
}

export async function modifierReglages(db: BaseDeDonnees, acteur: Acteur, brut: unknown): Promise<{ ok: true } | Refus> {
  if (acteur.role !== "admin") return refus(RESERVE);
  const s = reglagesSchema.safeParse(brut);
  if (!s.success) return premierProbleme(s.error);
  const r = s.data;
  return db.transaction(async (tx) => {
    const [avant] = await tx.select().from(schema.pressings).where(eq(schema.pressings.id, acteur.pressingId)).for("update");
    await tx.update(schema.pressings).set(r).where(eq(schema.pressings.id, acteur.pressingId));
    const changes = Object.fromEntries(
      (Object.keys(r) as (keyof typeof r)[]).filter((k) => avant[k] !== r[k]).map((k) => [k, { avant: avant[k], apres: r[k] }]),
    );
    await journaliser(tx, acteur, "reglages.modifier", "pressing", acteur.pressingId, { changes });
    return { ok: true as const };
  });
}

/* ======================================================================
 * Journal d'activité
 * ==================================================================== */

export const TAILLE_PAGE_JOURNAL = 50;

export type EntreeJournal = {
  id: number;
  action: string;
  objetType: string;
  objetId: string | null;
  details: Record<string, unknown> | null;
  auteur: string | null;
  role: Role | null;
  creeLe: Date;
};

export type FiltresJournal = { famille?: FamilleJournal; auteurId?: string; periode: Periode; page: number };

/** Journal du pressing, du plus récent au plus ancien, par pages de 50. */
export async function lireJournal(db: BaseDeDonnees, pressingId: string, f: FiltresJournal): Promise<{ entrees: EntreeJournal[]; suivante: boolean }> {
  const conditions: SQL[] = [
    eq(schema.journalAudit.pressingId, pressingId),
    gte(schema.journalAudit.creeLe, debutJourLocal(f.periode.du)),
    lt(schema.journalAudit.creeLe, debutJourLocal(ajouterJours(f.periode.au, 1))),
  ];
  // la famille vient d'une liste fermée : jamais de motif LIKE fourni par le navigateur
  if (f.famille) conditions.push(like(schema.journalAudit.action, `${f.famille}.%`));
  if (f.auteurId && z.uuid().safeParse(f.auteurId).success) conditions.push(eq(schema.journalAudit.auteurId, f.auteurId));
  const page = Number.isInteger(f.page) && f.page > 0 && f.page <= 1000 ? f.page : 1;

  const lignes = await db
    .select({
      id: schema.journalAudit.id,
      action: schema.journalAudit.action,
      objetType: schema.journalAudit.objetType,
      objetId: schema.journalAudit.objetId,
      details: schema.journalAudit.details,
      auteur: schema.utilisateurs.nom,
      role: schema.utilisateurs.role,
      creeLe: schema.journalAudit.creeLe,
    })
    .from(schema.journalAudit)
    .leftJoin(schema.utilisateurs, eq(schema.utilisateurs.id, schema.journalAudit.auteurId))
    .where(and(...conditions))
    .orderBy(desc(schema.journalAudit.creeLe), desc(schema.journalAudit.id))
    .limit(TAILLE_PAGE_JOURNAL + 1)
    .offset((page - 1) * TAILLE_PAGE_JOURNAL);
  return {
    entrees: lignes.slice(0, TAILLE_PAGE_JOURNAL).map((l) => ({ ...l, details: (l.details as Record<string, unknown> | null) ?? null })),
    suivante: lignes.length > TAILLE_PAGE_JOURNAL,
  };
}
