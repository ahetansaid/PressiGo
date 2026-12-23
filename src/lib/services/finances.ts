/**
 * Suivi financier du pressing (document projet §5.2).
 *
 * - Entrées : paiements des partenaires CONFIRMÉS par le gestionnaire (date de confirmation).
 * - Sorties : dépenses saisies (date de la dépense) et indemnisations d'incidents (date de clôture).
 * - Facturé : montant pressing des commandes devenues dues (récupérées par le partenaire) sur la période.
 * Chaque lecture est filtrée par pressing ; les montants viennent du circuit des commandes,
 * pas d'une saisie parallèle.
 */
import { and, desc, eq, gte, lt, sql } from "drizzle-orm";
import * as schema from "@/db/schema";
import type { Acteur } from "@/domain/commande/machine";
import { ajouterJours, debutJourLocal, jourLocal } from "@/domain/dates";
import { CATEGORIES_DEPENSE, LIBELLE_COURT_CATEGORIE, saisieDepenseSchema, type CategorieDepense, type Periode } from "@/domain/finances";
import { LIBELLE_MODE_PAIEMENT } from "@/domain/paiement";
import { journaliser, refus, type BaseDeDonnees, type Refus } from "./base";
import { comptesPartenaires } from "./paiements";

/** Bornes d'une période en instants : [minuit du premier jour ; minuit du lendemain du dernier[. */
function bornes(p: Periode): { debut: Date; fin: Date } {
  return { debut: debutJourLocal(p.du), fin: debutJourLocal(ajouterJours(p.au, 1)) };
}

/* ---------- dépenses ---------- */

export async function enregistrerDepense(
  db: BaseDeDonnees,
  acteur: Acteur,
  brut: unknown,
  aujourdHui: string = jourLocal(),
): Promise<{ ok: true; id: string; montant: number } | Refus> {
  if (acteur.role !== "gestionnaire") return refus("L'enregistrement des dépenses est réservé au gestionnaire.");
  const s = saisieDepenseSchema(aujourdHui).safeParse(brut);
  if (!s.success) {
    const i = s.error.issues[0];
    return refus(i?.message ?? "Saisie invalide.", typeof i?.path[0] === "string" ? i.path[0] : undefined);
  }
  const d = s.data;
  return db.transaction(async (tx) => {
    const [ligne] = await tx
      .insert(schema.depenses)
      .values({ pressingId: acteur.pressingId, categorie: d.categorie, libelle: d.libelle, montant: d.montant, dateDepense: d.dateDepense, saisiPar: acteur.id })
      .returning({ id: schema.depenses.id });
    await journaliser(tx, acteur, "depense.enregistrer", "depense", ligne.id, { categorie: d.categorie, montant: d.montant, date: d.dateDepense });
    return { ok: true as const, id: ligne.id, montant: d.montant };
  });
}

export type Depense = {
  id: string;
  categorie: CategorieDepense;
  libelle: string;
  montant: number;
  dateDepense: string;
  saisiPar: string;
  creeLe: Date;
};

export async function depensesDeLaPeriode(
  db: BaseDeDonnees,
  pressingId: string,
  p: Periode,
  limite = 500,
): Promise<{ depenses: Depense[]; total: number; parCategorie: Record<CategorieDepense, number>; tronque: boolean }> {
  const [lignes, totaux] = await Promise.all([
    db
      .select({
        id: schema.depenses.id,
        categorie: schema.depenses.categorie,
        libelle: schema.depenses.libelle,
        montant: schema.depenses.montant,
        dateDepense: schema.depenses.dateDepense,
        saisiPar: schema.utilisateurs.nom,
        creeLe: schema.depenses.creeLe,
      })
      .from(schema.depenses)
      .innerJoin(schema.utilisateurs, eq(schema.utilisateurs.id, schema.depenses.saisiPar))
      .where(and(eq(schema.depenses.pressingId, pressingId), gte(schema.depenses.dateDepense, p.du), sql`${schema.depenses.dateDepense} <= ${p.au}`))
      .orderBy(desc(schema.depenses.dateDepense), desc(schema.depenses.creeLe))
      .limit(limite + 1),
    // totaux calculés en base sur TOUTE la période, même si la liste est tronquée
    db
      .select({ categorie: schema.depenses.categorie, total: sql<number>`sum(${schema.depenses.montant})::int` })
      .from(schema.depenses)
      .where(and(eq(schema.depenses.pressingId, pressingId), gte(schema.depenses.dateDepense, p.du), sql`${schema.depenses.dateDepense} <= ${p.au}`))
      .groupBy(schema.depenses.categorie),
  ]);
  const parCategorie = Object.fromEntries(CATEGORIES_DEPENSE.map((c) => [c, 0])) as Record<CategorieDepense, number>;
  for (const t of totaux) parCategorie[t.categorie] = Number(t.total);
  return {
    depenses: lignes.slice(0, limite),
    total: Object.values(parCategorie).reduce((a, b) => a + b, 0),
    parCategorie,
    tronque: lignes.length > limite,
  };
}

/* ---------- situation ---------- */

export type SituationFinanciere = {
  periode: Periode;
  /** montant pressing des commandes récupérées par les partenaires sur la période */
  facture: number;
  /** paiements confirmés sur la période */
  encaisse: number;
  depenses: number;
  indemnisations: number;
  /** encaissé − dépenses − indemnisations */
  tresorerie: number;
  /** à date (pas seulement la période) : ce que les partenaires doivent encore */
  resteDu: number;
  /** à date : ce que les partenaires ont payé d'avance */
  avances: number;
  partenairesAuDessusDuSeuil: number;
};

export async function situationFinanciere(db: BaseDeDonnees, pressingId: string, p: Periode): Promise<SituationFinanciere> {
  const { debut, fin } = bornes(p);
  const [[facture], [encaisse], [depenses], [indemnisations], { comptes }] = await Promise.all([
    db
      .select({ v: sql<number>`coalesce(sum(${schema.commandes.montantPressing}), 0)::int` })
      .from(schema.commandes)
      .where(
        and(
          eq(schema.commandes.pressingId, pressingId),
          sql`${schema.commandes.statut} in ('remise_partenaire', 'cloturee')`,
          gte(schema.commandes.remisePartenaireLe, debut),
          lt(schema.commandes.remisePartenaireLe, fin),
        ),
      ),
    db
      .select({ v: sql<number>`coalesce(sum(${schema.paiements.montant}), 0)::int` })
      .from(schema.paiements)
      .where(
        and(
          eq(schema.paiements.pressingId, pressingId),
          eq(schema.paiements.statut, "confirme"),
          gte(schema.paiements.traiteLe, debut),
          lt(schema.paiements.traiteLe, fin),
        ),
      ),
    db
      .select({ v: sql<number>`coalesce(sum(${schema.depenses.montant}), 0)::int` })
      .from(schema.depenses)
      .where(and(eq(schema.depenses.pressingId, pressingId), gte(schema.depenses.dateDepense, p.du), sql`${schema.depenses.dateDepense} <= ${p.au}`)),
    db
      .select({ v: sql<number>`coalesce(sum(${schema.incidents.montantIndemnisation}), 0)::int` })
      .from(schema.incidents)
      .where(
        and(
          eq(schema.incidents.pressingId, pressingId),
          eq(schema.incidents.statut, "indemnise"),
          gte(schema.incidents.resoluLe, debut),
          lt(schema.incidents.resoluLe, fin),
        ),
      ),
    comptesPartenaires(db, pressingId),
  ]);
  const e = Number(encaisse.v);
  const d = Number(depenses.v);
  const i = Number(indemnisations.v);
  return {
    periode: p,
    facture: Number(facture.v),
    encaisse: e,
    depenses: d,
    indemnisations: i,
    tresorerie: e - d - i,
    resteDu: comptes.reduce((s, c) => s + Math.max(0, c.solde), 0),
    avances: comptes.reduce((s, c) => s + Math.max(0, -c.solde), 0),
    partenairesAuDessusDuSeuil: comptes.filter((c) => c.situation === "au_dessus").length,
  };
}

/* ---------- mouvements ---------- */

export type Mouvement = {
  cle: string;
  sens: "entree" | "sortie";
  nature: "paiement" | "depense" | "indemnisation";
  /** jour calendaire, heure du Bénin */
  jour: string;
  /** horodatage exact, quand il existe (les dépenses n'ont qu'un jour) */
  instant: Date | null;
  libelle: string;
  detail: string;
  montant: number;
};

/** Mouvements de la période, du plus récent au plus ancien. */
export async function mouvementsDeLaPeriode(
  db: BaseDeDonnees,
  pressingId: string,
  p: Periode,
  limite = 500,
): Promise<{ mouvements: Mouvement[]; tronque: boolean }> {
  const { debut, fin } = bornes(p);
  const [paiements, { depenses, tronque: depTronque }, indemnisations] = await Promise.all([
    db
      .select({
        id: schema.paiements.id,
        montant: schema.paiements.montant,
        mode: schema.paiements.mode,
        reference: schema.paiements.reference,
        traiteLe: schema.paiements.traiteLe,
        partenaire: schema.utilisateurs.nom,
      })
      .from(schema.paiements)
      .innerJoin(schema.utilisateurs, eq(schema.utilisateurs.id, schema.paiements.partenaireId))
      .where(
        and(
          eq(schema.paiements.pressingId, pressingId),
          eq(schema.paiements.statut, "confirme"),
          gte(schema.paiements.traiteLe, debut),
          lt(schema.paiements.traiteLe, fin),
        ),
      )
      .orderBy(desc(schema.paiements.traiteLe))
      .limit(limite + 1),
    depensesDeLaPeriode(db, pressingId, p, limite),
    db
      .select({
        id: schema.incidents.id,
        numero: schema.incidents.numero,
        montant: schema.incidents.montantIndemnisation,
        resoluLe: schema.incidents.resoluLe,
        commande: schema.commandes.numero,
        partenaire: schema.utilisateurs.nom,
      })
      .from(schema.incidents)
      .innerJoin(schema.commandes, eq(schema.commandes.id, schema.incidents.commandeId))
      .innerJoin(schema.utilisateurs, eq(schema.utilisateurs.id, schema.commandes.partenaireId))
      .where(
        and(
          eq(schema.incidents.pressingId, pressingId),
          eq(schema.incidents.statut, "indemnise"),
          gte(schema.incidents.resoluLe, debut),
          lt(schema.incidents.resoluLe, fin),
        ),
      )
      .orderBy(desc(schema.incidents.resoluLe))
      .limit(limite + 1),
  ]);

  const tous: Mouvement[] = [
    ...paiements.map((x) => ({
      cle: `p-${x.id}`,
      sens: "entree" as const,
      nature: "paiement" as const,
      jour: jourLocal(x.traiteLe!),
      instant: x.traiteLe,
      libelle: `Paiement de ${x.partenaire}`,
      detail: [LIBELLE_MODE_PAIEMENT[x.mode], x.reference ? `réf. ${x.reference}` : null].filter(Boolean).join(" · "),
      montant: x.montant,
    })),
    ...depenses.map((x) => ({
      cle: `d-${x.id}`,
      sens: "sortie" as const,
      nature: "depense" as const,
      jour: x.dateDepense,
      instant: null,
      libelle: x.libelle,
      detail: `${LIBELLE_COURT_CATEGORIE[x.categorie]} · saisi par ${x.saisiPar}`,
      montant: x.montant,
    })),
    ...indemnisations.map((x) => ({
      cle: `i-${x.id}`,
      sens: "sortie" as const,
      nature: "indemnisation" as const,
      jour: jourLocal(x.resoluLe!),
      instant: x.resoluLe,
      libelle: `Indemnisation ${x.numero} (${x.commande})`,
      detail: `Partenaire : ${x.partenaire}`,
      montant: x.montant ?? 0,
    })),
  ];
  // tri par jour, puis par heure quand elle existe ; une dépense (jour seul) passe après les mouvements horodatés du même jour
  tous.sort((a, b) => (a.jour !== b.jour ? (a.jour < b.jour ? 1 : -1) : (b.instant?.getTime() ?? 0) - (a.instant?.getTime() ?? 0)));
  const tronque = paiements.length > limite || depTronque || indemnisations.length > limite || tous.length > limite;
  return { mouvements: tous.slice(0, limite), tronque };
}
