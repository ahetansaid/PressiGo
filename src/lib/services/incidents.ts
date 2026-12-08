/**
 * Déclaration et lecture des incidents.
 *
 * - Seul le blanchisseur déclare : c'est lui qui a les articles en main entre la réception et
 *   la remise (le partenaire signale au comptoir, le blanchisseur enregistre).
 * - La commande est relue et verrouillée, filtrée par pressing : un identifiant d'un autre
 *   pressing donne la même réponse qu'un identifiant inexistant.
 * - Statut et étape au moment du constat sont pris en base, jamais dans la saisie.
 * - La photo est vérifiée par son contenu, rangée hors racine web sous une clé aléatoire.
 */
import { randomUUID } from "node:crypto";
import { and, desc, eq, sql, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { z } from "zod";
import * as schema from "@/db/schema";
import type { Acteur, Etape, StatutCommande } from "@/domain/commande/machine";
import {
  formaterNumeroIncident,
  LIBELLE_TYPE_INCIDENT,
  saisieIncidentSchema,
  STATUTS_DECLARABLES,
  verifierPhoto,
  type StatutIncident,
  type TypeIncident,
} from "@/domain/incident";
import type { Stockage } from "@/lib/stockage";
import { INTROUVABLE, journaliser, refus, type BaseDeDonnees, type Executeur, type Refus } from "./base";

export async function declarerIncident(
  db: BaseDeDonnees,
  acteur: Acteur,
  brut: unknown,
  photo: Uint8Array | null,
  stockage: Stockage,
): Promise<{ ok: true; id: string; numero: string } | Refus> {
  if (acteur.role !== "blanchisseur") return refus("Les incidents sont enregistrés par l'atelier.");
  const s = saisieIncidentSchema.safeParse(brut);
  if (!s.success) {
    const i = s.error.issues[0];
    return refus(i?.message ?? "Saisie invalide.", typeof i?.path[0] === "string" ? i.path[0] : undefined);
  }
  const saisie = s.data;

  let format = null;
  if (photo && photo.length > 0) {
    const v = verifierPhoto(photo);
    if (!v.ok) return refus(v.message, "photo");
    format = v.format;
  }

  return db.transaction(async (tx) => {
    const [cmd] = await tx
      .select({
        id: schema.commandes.id,
        numero: schema.commandes.numero,
        partenaireId: schema.commandes.partenaireId,
        statut: schema.commandes.statut,
        etape: schema.commandes.etape,
      })
      .from(schema.commandes)
      .where(and(eq(schema.commandes.id, saisie.commandeId), eq(schema.commandes.pressingId, acteur.pressingId)))
      .for("update");
    if (!cmd) return refus(INTROUVABLE, "commandeId");
    if (!STATUTS_DECLARABLES.includes(cmd.statut)) {
      return refus("Un incident se déclare pendant que la commande est au pressing : entre la réception et la récupération par le partenaire.", "commandeId");
    }

    if (saisie.pieceId) {
      const [piece] = await tx
        .select({ id: schema.pieces.id })
        .from(schema.pieces)
        .where(and(eq(schema.pieces.id, saisie.pieceId), eq(schema.pieces.commandeId, cmd.id)))
        .limit(1);
      if (!piece) return refus("Cet article ne fait pas partie de la commande choisie.", "pieceId");
    }

    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`incidents:${acteur.pressingId}`}))`);
    const [{ dernier }] = await tx
      .select({ dernier: sql<number>`coalesce(max(nullif(regexp_replace(${schema.incidents.numero}, '\\D', '', 'g'), '')::int), 0)` })
      .from(schema.incidents)
      .where(eq(schema.incidents.pressingId, acteur.pressingId));
    const numero = formaterNumeroIncident(Number(dernier) + 1);

    // fichier écrit avant l'insertion : si la transaction échoue, il reste un fichier orphelin
    // (sans danger) ; l'inverse laisserait une fiche pointant vers une photo absente
    let photoCle: string | null = null;
    if (photo && format) {
      photoCle = `incidents/${acteur.pressingId}/${randomUUID()}.${format.ext}`;
      await stockage.ecrire(photoCle, photo);
    }

    const [inc] = await tx
      .insert(schema.incidents)
      .values({
        pressingId: acteur.pressingId,
        numero,
        commandeId: cmd.id,
        pieceId: saisie.pieceId,
        type: saisie.type,
        statutConstat: cmd.statut,
        etapeConstat: cmd.etape,
        description: saisie.description,
        photoCle,
        declarePar: acteur.id,
      })
      .returning({ id: schema.incidents.id });

    // le partenaire est prévenu tout de suite (affichage des notifications : étape 5)
    await tx.insert(schema.notifications).values({
      pressingId: acteur.pressingId,
      destinataireId: cmd.partenaireId,
      type: "incident",
      titre: `Incident ${numero} sur ${cmd.numero}`,
      corps: `${LIBELLE_TYPE_INCIDENT[saisie.type]} : ${saisie.description.slice(0, 140)}`,
      lien: `/partenaire/commandes/${cmd.id}`,
    });

    await journaliser(tx, acteur, "incident.declarer", "incident", inc.id, {
      numero,
      commande: cmd.numero,
      type: saisie.type,
      statutConstat: cmd.statut,
      etapeConstat: cmd.etape,
      photo: photoCle !== null,
    });

    return { ok: true as const, id: inc.id, numero };
  });
}

/* ---------- lectures ---------- */

export type ResumeIncident = {
  id: string;
  numero: string;
  commandeId: string;
  commande: string;
  type: TypeIncident;
  statut: StatutIncident;
  statutConstat: StatutCommande;
  etapeConstat: Etape | null;
  description: string;
  etiquette: string | null;
  article: string | null;
  photo: boolean;
  declarePar: string;
  creeLe: Date;
};

async function lister(ex: Executeur, conditions: SQL[], limite: number): Promise<ResumeIncident[]> {
  const declarant = alias(schema.utilisateurs, "declarant");
  const lignes = await ex
    .select({
      id: schema.incidents.id,
      numero: schema.incidents.numero,
      commandeId: schema.incidents.commandeId,
      commande: schema.commandes.numero,
      type: schema.incidents.type,
      statut: schema.incidents.statut,
      statutConstat: schema.incidents.statutConstat,
      etapeConstat: schema.incidents.etapeConstat,
      description: schema.incidents.description,
      etiquette: schema.pieces.etiquette,
      article: schema.lignesCommande.libelle,
      photoCle: schema.incidents.photoCle,
      declarePar: declarant.nom,
      creeLe: schema.incidents.creeLe,
    })
    .from(schema.incidents)
    .innerJoin(schema.commandes, eq(schema.commandes.id, schema.incidents.commandeId))
    .innerJoin(declarant, eq(declarant.id, schema.incidents.declarePar))
    .leftJoin(schema.pieces, eq(schema.pieces.id, schema.incidents.pieceId))
    .leftJoin(schema.lignesCommande, eq(schema.lignesCommande.id, schema.pieces.ligneId))
    .where(and(...conditions))
    .orderBy(desc(schema.incidents.creeLe))
    .limit(limite);
  // la clé de stockage ne sort jamais du serveur
  return lignes.map(({ photoCle, ...l }) => ({ ...l, photo: photoCle !== null }));
}

/** Incidents du pressing (atelier, gestion). */
export function incidentsDuPressing(db: BaseDeDonnees, pressingId: string, limite = 100) {
  return lister(db, [eq(schema.incidents.pressingId, pressingId)], limite);
}

/** Incidents d'une commande, pour un membre du pressing ou pour le partenaire propriétaire. */
export async function incidentsDeCommande(db: BaseDeDonnees, acteur: Acteur, commandeId: string): Promise<ResumeIncident[]> {
  if (!z.uuid().safeParse(commandeId).success) return [];
  const conditions: SQL[] = [eq(schema.incidents.pressingId, acteur.pressingId), eq(schema.incidents.commandeId, commandeId)];
  if (acteur.role === "partenaire") conditions.push(eq(schema.commandes.partenaireId, acteur.id));
  return lister(db, conditions, 50);
}

/**
 * Clé de la photo d'un incident, si l'acteur a le droit de la voir : personnel du même pressing,
 * ou partenaire propriétaire de la commande. Sinon null (même réponse que « n'existe pas »).
 */
export async function clePhotoIncident(db: BaseDeDonnees, acteur: Acteur, incidentId: string): Promise<string | null> {
  if (!z.uuid().safeParse(incidentId).success) return null;
  const [r] = await db
    .select({ cle: schema.incidents.photoCle, partenaireId: schema.commandes.partenaireId })
    .from(schema.incidents)
    .innerJoin(schema.commandes, eq(schema.commandes.id, schema.incidents.commandeId))
    .where(and(eq(schema.incidents.id, incidentId), eq(schema.incidents.pressingId, acteur.pressingId)))
    .limit(1);
  if (!r?.cle) return null;
  if (acteur.role === "partenaire" && r.partenaireId !== acteur.id) return null;
  return r.cle;
}
