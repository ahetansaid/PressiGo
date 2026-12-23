/**
 * Paiements des partenaires au pressing (document projet §5.1) : déclaratif, aucun encaissement.
 *
 * - Le partenaire DÉCLARE un versement fait hors plateforme (espèces, mobile money…).
 * - Le gestionnaire le CONFIRME après l'avoir constaté, ou le REFUSE avec un motif.
 * - Seule la confirmation réduit le solde ; elle répartit le montant sur les commandes dues,
 *   de la plus ancienne à la plus récente. Le surplus reste une avance.
 *
 * Toutes les requêtes portent le filtre pressing (et propriétaire pour le partenaire) :
 * un identifiant d'un autre pressing répond comme un identifiant inexistant.
 */
import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { z } from "zod";
import * as schema from "@/db/schema";
import type { Acteur } from "@/domain/commande/machine";
import { formaterFCFA, soldePartenaire, statutReglement, type StatutReglement } from "@/domain/montants";
import {
  affecterPaiement,
  LIBELLE_MODE_PAIEMENT,
  MAX_PAIEMENTS_EN_ATTENTE,
  motifRejetSchema,
  saisiePaiementSchema,
  situationSolde,
  STATUTS_DUS,
  type ModePaiement,
  type SituationSolde,
  type StatutPaiement,
} from "@/domain/paiement";
import { colonneExterieure, journaliser, refus, type BaseDeDonnees, type Executeur, type Refus } from "./base";
import { notifier, notifierRole } from "./notifications";

export const PAIEMENT_INTROUVABLE = "Paiement introuvable.";

/** Sérialise les opérations qui touchent le compte d'un partenaire (déclaration, affectation). */
async function verrouillerCompte(ex: Executeur, partenaireId: string) {
  await ex.execute(sql`select pg_advisory_xact_lock(hashtext(${`compte:${partenaireId}`}))`);
}

/* ---------- déclaration (partenaire) ---------- */

export async function declarerPaiement(
  db: BaseDeDonnees,
  acteur: Acteur,
  brut: unknown,
): Promise<{ ok: true; id: string; montant: number } | Refus> {
  if (acteur.role !== "partenaire") return refus("Seul le partenaire déclare ses paiements au pressing.");
  const s = saisiePaiementSchema.safeParse(brut);
  if (!s.success) {
    const i = s.error.issues[0];
    return refus(i?.message ?? "Saisie invalide.", typeof i?.path[0] === "string" ? i.path[0] : undefined);
  }
  const saisie = s.data;
  if (saisie.mode === "mobile_money" && !saisie.reference) {
    return refus("Indiquez la référence de la transaction mobile money : le gestionnaire s'en sert pour la retrouver.", "reference");
  }

  return db.transaction(async (tx) => {
    await verrouillerCompte(tx, acteur.id);
    const [{ n }] = await tx
      .select({ n: sql<number>`count(*)::int` })
      .from(schema.paiements)
      .where(
        and(
          eq(schema.paiements.pressingId, acteur.pressingId),
          eq(schema.paiements.partenaireId, acteur.id),
          eq(schema.paiements.statut, "declare"),
        ),
      );
    if (n >= MAX_PAIEMENTS_EN_ATTENTE) {
      return refus(`Vous avez déjà ${n} paiements en attente de confirmation. Attendez que le pressing les traite avant d'en déclarer d'autres.`);
    }

    const [p] = await tx
      .insert(schema.paiements)
      .values({
        pressingId: acteur.pressingId,
        partenaireId: acteur.id,
        montant: saisie.montant,
        mode: saisie.mode,
        reference: saisie.reference,
        declarePar: acteur.id,
      })
      .returning({ id: schema.paiements.id });

    const [moi] = await tx.select({ nom: schema.utilisateurs.nom }).from(schema.utilisateurs).where(eq(schema.utilisateurs.id, acteur.id)).limit(1);
    await notifierRole(tx, "gestionnaire", {
      pressingId: acteur.pressingId,
      type: "paiement",
      titre: `Paiement à confirmer : ${formaterFCFA(saisie.montant)}`,
      corps: `${moi?.nom ?? "Un partenaire"} déclare avoir versé ${formaterFCFA(saisie.montant)} (${LIBELLE_MODE_PAIEMENT[saisie.mode].toLowerCase()}${
        saisie.reference ? `, référence ${saisie.reference}` : ""
      }).`,
      lien: "/gestion/paiements",
    });

    await journaliser(tx, acteur, "paiement.declarer", "paiement", p.id, { montant: saisie.montant, mode: saisie.mode, reference: saisie.reference });
    return { ok: true as const, id: p.id, montant: saisie.montant };
  });
}

/* ---------- traitement (gestionnaire) ---------- */

const decisionSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("confirmer") }),
  z.object({ type: z.literal("rejeter"), motif: motifRejetSchema }),
]);

export type Traitement =
  | { ok: true; statut: "confirme"; montant: number; affecte: number; avance: number }
  | { ok: true; statut: "rejete"; montant: number };

export async function traiterPaiement(db: BaseDeDonnees, acteur: Acteur, paiementId: string, brut: unknown): Promise<Traitement | Refus> {
  if (acteur.role !== "gestionnaire") return refus("Seul le gestionnaire confirme ou refuse les paiements.");
  if (!z.uuid().safeParse(paiementId).success) return refus(PAIEMENT_INTROUVABLE);
  const d = decisionSchema.safeParse(brut);
  if (!d.success) {
    const i = d.error.issues[0];
    return refus(i?.message ?? "Décision invalide.", i?.path[0] === "motif" ? "motif" : undefined);
  }
  const decision = d.data;

  return db.transaction(async (tx) => {
    // lecture sans verrou pour connaître le partenaire, puis verrou de compte, puis relecture verrouillée
    const [apercu] = await tx
      .select({ partenaireId: schema.paiements.partenaireId })
      .from(schema.paiements)
      .where(and(eq(schema.paiements.id, paiementId), eq(schema.paiements.pressingId, acteur.pressingId)))
      .limit(1);
    if (!apercu) return refus(PAIEMENT_INTROUVABLE);
    await verrouillerCompte(tx, apercu.partenaireId);

    const [p] = await tx
      .select({ id: schema.paiements.id, partenaireId: schema.paiements.partenaireId, montant: schema.paiements.montant, statut: schema.paiements.statut })
      .from(schema.paiements)
      .where(and(eq(schema.paiements.id, paiementId), eq(schema.paiements.pressingId, acteur.pressingId)))
      .for("update");
    if (!p) return refus(PAIEMENT_INTROUVABLE);
    if (p.statut !== "declare") {
      return refus(p.statut === "confirme" ? "Ce paiement a déjà été confirmé." : "Ce paiement a déjà été refusé.");
    }

    const maintenant = new Date();
    const lienPartenaire = "/partenaire/solde";

    if (decision.type === "rejeter") {
      await tx
        .update(schema.paiements)
        .set({ statut: "rejete", traitePar: acteur.id, traiteLe: maintenant, motifRejet: decision.motif })
        .where(eq(schema.paiements.id, p.id));
      await notifier(tx, {
        pressingId: acteur.pressingId,
        destinataireId: p.partenaireId,
        type: "paiement",
        titre: `Paiement de ${formaterFCFA(p.montant)} refusé`,
        corps: `Motif : ${decision.motif}`,
        lien: lienPartenaire,
      });
      await journaliser(tx, acteur, "paiement.rejeter", "paiement", p.id, { montant: p.montant, motif: decision.motif });
      return { ok: true as const, statut: "rejete" as const, montant: p.montant };
    }

    // commandes dues du partenaire, de la plus ancienne récupération à la plus récente
    const dues = await commandesDues(tx, acteur.pressingId, p.partenaireId);
    const { affectations, avance } = affecterPaiement(
      p.montant,
      dues.map((c) => ({ id: c.id, du: c.du, dejaAffecte: c.dejaAffecte })),
    );
    if (affectations.length > 0) {
      await tx.insert(schema.paiementCommandes).values(affectations.map((a) => ({ paiementId: p.id, commandeId: a.commandeId, montantAffecte: a.montant })));
    }
    await tx.update(schema.paiements).set({ statut: "confirme", traitePar: acteur.id, traiteLe: maintenant }).where(eq(schema.paiements.id, p.id));

    const affecte = p.montant - avance;
    await notifier(tx, {
      pressingId: acteur.pressingId,
      destinataireId: p.partenaireId,
      type: "paiement",
      titre: `Paiement de ${formaterFCFA(p.montant)} confirmé`,
      corps:
        affectations.length > 0
          ? `Il règle ${affectations.length} commande${affectations.length > 1 ? "s" : ""}${avance > 0 ? ` ; ${formaterFCFA(avance)} restent en avance` : ""}.`
          : "Aucune commande n'était due : le montant est gardé en avance.",
      lien: lienPartenaire,
    });
    await journaliser(tx, acteur, "paiement.confirmer", "paiement", p.id, {
      montant: p.montant,
      affectations: affectations.map((a) => ({ commande: dues.find((c) => c.id === a.commandeId)?.numero, montant: a.montant })),
      avance,
    });
    return { ok: true as const, statut: "confirme" as const, montant: p.montant, affecte, avance };
  });
}

/* ---------- lectures ---------- */

type CommandeDueDetail = { id: string; numero: string; du: number; dejaAffecte: number; remiseLe: Date | null };

/** Commandes récupérées par le partenaire, avec ce que les paiements CONFIRMÉS leur ont déjà affecté. */
async function commandesDues(ex: Executeur, pressingId: string, partenaireId: string): Promise<CommandeDueDetail[]> {
  const lignes = await ex
    .select({
      id: schema.commandes.id,
      numero: schema.commandes.numero,
      du: schema.commandes.montantPressing,
      remiseLe: schema.commandes.remisePartenaireLe,
      dejaAffecte: sql<number>`coalesce((
        select sum(${schema.paiementCommandes.montantAffecte})::int
        from ${schema.paiementCommandes}
        inner join ${schema.paiements} on ${schema.paiements.id} = ${schema.paiementCommandes.paiementId}
        where ${schema.paiementCommandes.commandeId} = ${colonneExterieure(schema.commandes.id)} and ${schema.paiements.statut} = 'confirme'
      ), 0)`,
    })
    .from(schema.commandes)
    .where(
      and(
        eq(schema.commandes.pressingId, pressingId),
        eq(schema.commandes.partenaireId, partenaireId),
        inArray(schema.commandes.statut, [...STATUTS_DUS]),
      ),
    )
    .orderBy(asc(schema.commandes.remisePartenaireLe), asc(schema.commandes.creeLe));
  return lignes.map((l) => ({ ...l, dejaAffecte: Number(l.dejaAffecte) }));
}

export type ResumePaiement = {
  id: string;
  montant: number;
  mode: ModePaiement;
  reference: string | null;
  statut: StatutPaiement;
  motifRejet: string | null;
  declareLe: Date;
  traiteLe: Date | null;
};

export type CompteDuPartenaire = {
  /** total dû au pressing − paiements confirmés ; négatif = avance */
  solde: number;
  totalDu: number;
  confirme: number;
  enAttente: number;
  seuil: number;
  situation: SituationSolde;
  paiements: ResumePaiement[];
  /** commandes dues, la plus récente d'abord */
  commandes: { id: string; numero: string; du: number; regle: number; reglement: StatutReglement; remiseLe: Date | null }[];
};

/** Le compte d'un partenaire, vu par lui-même (ou par le gestionnaire du même pressing). */
export async function compteDuPartenaire(db: Executeur, pressingId: string, partenaireId: string): Promise<CompteDuPartenaire> {
  const [dues, paiements, [pressing]] = await Promise.all([
    commandesDues(db, pressingId, partenaireId),
    db
      .select({
        id: schema.paiements.id,
        montant: schema.paiements.montant,
        mode: schema.paiements.mode,
        reference: schema.paiements.reference,
        statut: schema.paiements.statut,
        motifRejet: schema.paiements.motifRejet,
        declareLe: schema.paiements.declareLe,
        traiteLe: schema.paiements.traiteLe,
      })
      .from(schema.paiements)
      .where(and(eq(schema.paiements.pressingId, pressingId), eq(schema.paiements.partenaireId, partenaireId)))
      .orderBy(desc(schema.paiements.declareLe))
      .limit(500),
    db.select({ seuil: schema.pressings.seuilSoldePartenaire }).from(schema.pressings).where(eq(schema.pressings.id, pressingId)).limit(1),
  ]);

  const totalDu = dues.reduce((s, c) => s + c.du, 0);
  const confirme = paiements.filter((p) => p.statut === "confirme").reduce((s, p) => s + p.montant, 0);
  const enAttente = paiements.filter((p) => p.statut === "declare").reduce((s, p) => s + p.montant, 0);
  const solde = soldePartenaire(totalDu, confirme);
  const seuil = pressing?.seuil ?? 100_000;
  return {
    solde,
    totalDu,
    confirme,
    enAttente,
    seuil,
    situation: situationSolde(solde, seuil),
    paiements: paiements.slice(0, 50),
    commandes: dues
      .map((c) => ({ id: c.id, numero: c.numero, du: c.du, regle: c.dejaAffecte, reglement: statutReglement(c.du, c.dejaAffecte), remiseLe: c.remiseLe }))
      .reverse(),
  };
}

export type PaiementATraiter = ResumePaiement & { partenaireId: string; partenaire: string; traitePar: string | null };

/** Paiements du pressing : à confirmer (les plus anciens d'abord), puis les derniers traités. */
export async function paiementsDuPressing(db: BaseDeDonnees, pressingId: string): Promise<{ aTraiter: PaiementATraiter[]; traites: PaiementATraiter[] }> {
  const partenaire = alias(schema.utilisateurs, "partenaire");
  const gestionnaire = alias(schema.utilisateurs, "gestionnaire");
  const colonnes = {
    id: schema.paiements.id,
    montant: schema.paiements.montant,
    mode: schema.paiements.mode,
    reference: schema.paiements.reference,
    statut: schema.paiements.statut,
    motifRejet: schema.paiements.motifRejet,
    declareLe: schema.paiements.declareLe,
    traiteLe: schema.paiements.traiteLe,
    partenaireId: schema.paiements.partenaireId,
    partenaire: partenaire.nom,
    traitePar: gestionnaire.nom,
  };
  const base = () =>
    db
      .select(colonnes)
      .from(schema.paiements)
      .innerJoin(partenaire, eq(partenaire.id, schema.paiements.partenaireId))
      .leftJoin(gestionnaire, eq(gestionnaire.id, schema.paiements.traitePar));
  const [aTraiter, traites] = await Promise.all([
    base()
      .where(and(eq(schema.paiements.pressingId, pressingId), eq(schema.paiements.statut, "declare")))
      .orderBy(asc(schema.paiements.declareLe))
      .limit(200),
    base()
      .where(and(eq(schema.paiements.pressingId, pressingId), sql`${schema.paiements.statut} <> 'declare'`))
      .orderBy(desc(schema.paiements.traiteLe))
      .limit(30),
  ]);
  return { aTraiter, traites };
}

export type ComptePartenaire = {
  id: string;
  nom: string;
  telephone: string;
  zone: string | null;
  actif: boolean;
  totalDu: number;
  confirme: number;
  enAttente: number;
  solde: number;
  situation: SituationSolde;
  dernierPaiement: Date | null;
};

/** Situation de tous les partenaires du pressing, ceux qui doivent le plus en premier. */
export async function comptesPartenaires(db: BaseDeDonnees, pressingId: string): Promise<{ seuil: number; comptes: ComptePartenaire[] }> {
  const statutsDus = sql.join(
    STATUTS_DUS.map((s) => sql`${s}`),
    sql`, `,
  );
  const [lignes, [pressing]] = await Promise.all([
    db
      .select({
        id: schema.utilisateurs.id,
        nom: schema.utilisateurs.nom,
        telephone: schema.utilisateurs.telephone,
        zone: schema.utilisateurs.zone,
        actif: schema.utilisateurs.actif,
        totalDu: sql<number>`coalesce((select sum(${schema.commandes.montantPressing})::int from ${schema.commandes}
          where ${schema.commandes.partenaireId} = ${colonneExterieure(schema.utilisateurs.id)} and ${schema.commandes.pressingId} = ${pressingId}
          and ${schema.commandes.statut} in (${statutsDus})), 0)`,
        confirme: sql<number>`coalesce((select sum(${schema.paiements.montant})::int from ${schema.paiements}
          where ${schema.paiements.partenaireId} = ${colonneExterieure(schema.utilisateurs.id)} and ${schema.paiements.pressingId} = ${pressingId}
          and ${schema.paiements.statut} = 'confirme'), 0)`,
        enAttente: sql<number>`coalesce((select sum(${schema.paiements.montant})::int from ${schema.paiements}
          where ${schema.paiements.partenaireId} = ${colonneExterieure(schema.utilisateurs.id)} and ${schema.paiements.pressingId} = ${pressingId}
          and ${schema.paiements.statut} = 'declare'), 0)`,
        dernierPaiement: sql<Date | null>`(select max(${schema.paiements.traiteLe}) from ${schema.paiements}
          where ${schema.paiements.partenaireId} = ${colonneExterieure(schema.utilisateurs.id)} and ${schema.paiements.pressingId} = ${pressingId}
          and ${schema.paiements.statut} = 'confirme')`,
      })
      .from(schema.utilisateurs)
      .where(and(eq(schema.utilisateurs.pressingId, pressingId), eq(schema.utilisateurs.role, "partenaire")))
      .orderBy(asc(schema.utilisateurs.nom)),
    db.select({ seuil: schema.pressings.seuilSoldePartenaire }).from(schema.pressings).where(eq(schema.pressings.id, pressingId)).limit(1),
  ]);
  const seuil = pressing?.seuil ?? 100_000;
  const comptes = lignes
    .map((l) => {
      const totalDu = Number(l.totalDu);
      const confirme = Number(l.confirme);
      const solde = soldePartenaire(totalDu, confirme);
      return {
        ...l,
        totalDu,
        confirme,
        enAttente: Number(l.enAttente),
        solde,
        situation: situationSolde(solde, seuil),
        dernierPaiement: l.dernierPaiement ? new Date(l.dernierPaiement) : null,
      };
    })
    .sort((a, b) => b.solde - a.solde);
  return { seuil, comptes };
}

/* ---------- rappel de solde (gestionnaire) ---------- */

/** Un rappel par partenaire et par 24 h au plus : au-delà, c'est du harcèlement, pas un rappel. */
export const DELAI_ENTRE_RAPPELS_HEURES = 24;
export const PARTENAIRE_INTROUVABLE = "Partenaire introuvable.";

/**
 * Envoie au partenaire une notification « rappel de solde » (document projet §7).
 * Refusé si le partenaire ne doit rien, ou s'il a déjà reçu un rappel dans les dernières 24 h.
 * Le verrou du compte empêche deux rappels simultanés (double clic, deux gestionnaires).
 */
export async function envoyerRappelSolde(
  db: BaseDeDonnees,
  acteur: Acteur,
  partenaireId: string,
  maintenant: Date = new Date(),
): Promise<{ ok: true; partenaire: string; solde: number } | Refus> {
  if (acteur.role !== "gestionnaire") return refus("Les rappels de solde sont envoyés par le gestionnaire.");
  if (!z.uuid().safeParse(partenaireId).success) return refus(PARTENAIRE_INTROUVABLE);

  return db.transaction(async (tx) => {
    const [p] = await tx
      .select({ id: schema.utilisateurs.id, nom: schema.utilisateurs.nom, actif: schema.utilisateurs.actif })
      .from(schema.utilisateurs)
      .where(and(eq(schema.utilisateurs.id, partenaireId), eq(schema.utilisateurs.pressingId, acteur.pressingId), eq(schema.utilisateurs.role, "partenaire")))
      .limit(1);
    if (!p) return refus(PARTENAIRE_INTROUVABLE);
    if (!p.actif) return refus(`Le compte de ${p.nom} est désactivé : il ne verrait pas le rappel.`);

    await verrouillerCompte(tx, p.id);
    const depuis = new Date(maintenant.getTime() - DELAI_ENTRE_RAPPELS_HEURES * 3_600_000);
    const [recent] = await tx
      .select({ creeLe: schema.notifications.creeLe })
      .from(schema.notifications)
      .where(
        and(
          eq(schema.notifications.destinataireId, p.id),
          eq(schema.notifications.pressingId, acteur.pressingId),
          eq(schema.notifications.type, "rappel_solde"),
          sql`${schema.notifications.creeLe} > ${depuis}`,
        ),
      )
      .limit(1);
    if (recent) return refus(`${p.nom} a déjà reçu un rappel ces dernières 24 heures. Vous pourrez en renvoyer un demain.`);

    const compte = await compteDuPartenaire(tx, acteur.pressingId, p.id);
    if (compte.solde <= 0) return refus(`${p.nom} ne doit rien au pressing : aucun rappel à envoyer.`);

    await notifier(tx, {
      pressingId: acteur.pressingId,
      destinataireId: p.id,
      type: "rappel_solde",
      titre: `Rappel : ${formaterFCFA(compte.solde)} à régler au pressing`,
      corps:
        compte.enAttente > 0
          ? `Votre solde est de ${formaterFCFA(compte.solde)}. ${formaterFCFA(compte.enAttente)} déjà déclarés attendent la confirmation du pressing.`
          : `Votre solde est de ${formaterFCFA(compte.solde)} pour les commandes récupérées. Merci de le régler et de déclarer votre paiement.`,
      lien: "/partenaire/solde",
    });
    await journaliser(tx, acteur, "solde.rappeler", "utilisateur", p.id, { solde: compte.solde });
    return { ok: true as const, partenaire: p.nom, solde: compte.solde };
  });
}
