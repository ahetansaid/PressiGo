/**
 * Lectures de l'espace atelier. Chaque requête porte le filtre pressing : une commande d'un
 * autre pressing n'existe pas pour l'atelier.
 *
 * Minimisation : l'atelier voit le partenaire et les articles, jamais le client final
 * (nom, téléphone) ni les montants. Il n'en a pas besoin pour traiter le linge.
 */
import { and, asc, eq, gte, inArray, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { z } from "zod";
import * as schema from "@/db/schema";
import { FUSEAU } from "@/domain/dates";
import type { Etape, StatutCommande, Verdict } from "@/domain/commande/machine";
import { colonneExterieure, type BaseDeDonnees } from "./base";

const nbPieces = sql<number>`(select count(*)::int from ${schema.pieces} where ${schema.pieces.commandeId} = ${colonneExterieure(schema.commandes.id)})`;

/* ---------- tableau ---------- */

export type CarteAtelier = {
  id: string;
  numero: string;
  statut: StatutCommande;
  etape: Etape | null;
  datePromise: string;
  partenaire: string;
  articles: number;
  /** dernier événement = report de l'étiquetage */
  reportee: boolean;
  incidentsOuverts: number;
};

export async function tableauAtelier(db: BaseDeDonnees, pressingId: string): Promise<CarteAtelier[]> {
  const partenaire = alias(schema.utilisateurs, "partenaire");
  return db
    .select({
      id: schema.commandes.id,
      numero: schema.commandes.numero,
      statut: schema.commandes.statut,
      etape: schema.commandes.etape,
      datePromise: schema.commandes.datePromise,
      partenaire: partenaire.nom,
      articles: nbPieces,
      reportee: sql<boolean>`coalesce((select ${schema.evenementsCommande.action} = 'reporter' from ${schema.evenementsCommande}
        where ${schema.evenementsCommande.commandeId} = ${colonneExterieure(schema.commandes.id)} order by ${schema.evenementsCommande.id} desc limit 1), false)`,
      incidentsOuverts: sql<number>`(select count(*)::int from ${schema.incidents} where ${schema.incidents.commandeId} = ${colonneExterieure(schema.commandes.id)}
        and ${schema.incidents.statut} in ('declare', 'en_traitement'))`,
    })
    .from(schema.commandes)
    .innerJoin(partenaire, eq(partenaire.id, schema.commandes.partenaireId))
    .where(and(eq(schema.commandes.pressingId, pressingId), inArray(schema.commandes.statut, ["transmise", "en_traitement"])))
    .orderBy(asc(schema.commandes.datePromise), asc(schema.commandes.creeLe))
    .limit(500);
}

/* ---------- fiche d'une commande ---------- */

export type FicheAtelier = {
  id: string;
  numero: string;
  statut: StatutCommande;
  etape: Etape | null;
  datePromise: string;
  observations: string | null;
  partenaire: string;
  creeLe: Date;
  pieces: { id: string; etiquette: string; libelle: string }[];
  reception: { pieceId: string; verdict: Verdict; commentaire: string | null }[];
  evenements: {
    action: string;
    versStatut: StatutCommande;
    deEtape: Etape | null;
    versEtape: Etape | null;
    ecarts: number;
    observation: string | null;
    auteur: string;
    creeLe: Date;
  }[];
};

export async function lireFicheAtelier(db: BaseDeDonnees, pressingId: string, commandeId: string): Promise<FicheAtelier | null> {
  if (!z.uuid().safeParse(commandeId).success) return null;
  const partenaire = alias(schema.utilisateurs, "partenaire");
  const [c] = await db
    .select({
      id: schema.commandes.id,
      numero: schema.commandes.numero,
      statut: schema.commandes.statut,
      etape: schema.commandes.etape,
      datePromise: schema.commandes.datePromise,
      observations: schema.commandes.observations,
      partenaire: partenaire.nom,
      creeLe: schema.commandes.creeLe,
    })
    .from(schema.commandes)
    .innerJoin(partenaire, eq(partenaire.id, schema.commandes.partenaireId))
    .where(and(eq(schema.commandes.id, commandeId), eq(schema.commandes.pressingId, pressingId)))
    .limit(1);
  if (!c) return null;

  const auteur = alias(schema.utilisateurs, "auteur");
  const [pieces, reception, evenements] = await Promise.all([
    db
      .select({ id: schema.pieces.id, etiquette: schema.pieces.etiquette, libelle: schema.lignesCommande.libelle })
      .from(schema.pieces)
      .innerJoin(schema.lignesCommande, eq(schema.lignesCommande.id, schema.pieces.ligneId))
      .where(eq(schema.pieces.commandeId, c.id))
      .orderBy(asc(schema.pieces.etiquette)),
    db
      .select({ pieceId: schema.controlePieces.pieceId, verdict: schema.controlePieces.verdict, commentaire: schema.controlePieces.commentaire })
      .from(schema.controlePieces)
      .innerJoin(schema.controles, eq(schema.controles.id, schema.controlePieces.controleId))
      .where(and(eq(schema.controles.commandeId, c.id), eq(schema.controles.type, "reception"))),
    db
      .select({
        action: schema.evenementsCommande.action,
        versStatut: schema.evenementsCommande.versStatut,
        deEtape: schema.evenementsCommande.deEtape,
        versEtape: schema.evenementsCommande.versEtape,
        ecarts: schema.evenementsCommande.ecarts,
        observation: schema.evenementsCommande.observation,
        auteur: auteur.nom,
        creeLe: schema.evenementsCommande.creeLe,
      })
      .from(schema.evenementsCommande)
      .innerJoin(auteur, eq(auteur.id, schema.evenementsCommande.auteurId))
      .where(eq(schema.evenementsCommande.commandeId, c.id))
      .orderBy(asc(schema.evenementsCommande.id)),
  ]);

  return { ...c, pieces, reception, evenements };
}

/* ---------- remises au partenaire ---------- */

export type RemiseAtelier = { id: string; numero: string; partenaire: string; articles: number; depuis: Date | null };

export async function remisesAtelier(db: BaseDeDonnees, pressingId: string): Promise<{ enAttente: RemiseAtelier[]; confirmeesAujourdhui: RemiseAtelier[] }> {
  const partenaire = alias(schema.utilisateurs, "partenaire");
  const champs = (depuis: typeof schema.commandes.preteLe | typeof schema.commandes.remisePartenaireLe) => ({
    id: schema.commandes.id,
    numero: schema.commandes.numero,
    partenaire: partenaire.nom,
    articles: nbPieces,
    depuis,
  });
  // minuit, heure de Porto-Novo
  const debutJour = sql<Date>`(date_trunc('day', now() at time zone ${FUSEAU}) at time zone ${FUSEAU})`;
  const [enAttente, confirmeesAujourdhui] = await Promise.all([
    db
      .select(champs(schema.commandes.preteLe))
      .from(schema.commandes)
      .innerJoin(partenaire, eq(partenaire.id, schema.commandes.partenaireId))
      .where(and(eq(schema.commandes.pressingId, pressingId), eq(schema.commandes.statut, "prete")))
      .orderBy(asc(schema.commandes.preteLe))
      .limit(500),
    db
      .select(champs(schema.commandes.remisePartenaireLe))
      .from(schema.commandes)
      .innerJoin(partenaire, eq(partenaire.id, schema.commandes.partenaireId))
      .where(and(eq(schema.commandes.pressingId, pressingId), gte(schema.commandes.remisePartenaireLe, debutJour)))
      .orderBy(asc(schema.commandes.remisePartenaireLe))
      .limit(500),
  ]);
  return { enAttente, confirmeesAujourdhui };
}

/* ---------- commandes concernées par un incident ---------- */

export type CommandeDeclarable = {
  id: string;
  numero: string;
  partenaire: string;
  statut: StatutCommande;
  etape: Etape | null;
  pieces: { id: string; etiquette: string; libelle: string }[];
};

/** Commandes au pressing (entre réception et récupération), avec leurs articles. */
export async function commandesDeclarables(db: BaseDeDonnees, pressingId: string): Promise<CommandeDeclarable[]> {
  const partenaire = alias(schema.utilisateurs, "partenaire");
  const commandes = await db
    .select({
      id: schema.commandes.id,
      numero: schema.commandes.numero,
      partenaire: partenaire.nom,
      statut: schema.commandes.statut,
      etape: schema.commandes.etape,
    })
    .from(schema.commandes)
    .innerJoin(partenaire, eq(partenaire.id, schema.commandes.partenaireId))
    .where(and(eq(schema.commandes.pressingId, pressingId), inArray(schema.commandes.statut, ["en_traitement", "prete"])))
    .orderBy(asc(schema.commandes.numero))
    .limit(300);
  if (commandes.length === 0) return [];

  const pieces = await db
    .select({ commandeId: schema.pieces.commandeId, id: schema.pieces.id, etiquette: schema.pieces.etiquette, libelle: schema.lignesCommande.libelle })
    .from(schema.pieces)
    .innerJoin(schema.lignesCommande, eq(schema.lignesCommande.id, schema.pieces.ligneId))
    .where(
      and(
        eq(schema.pieces.pressingId, pressingId),
        inArray(
          schema.pieces.commandeId,
          commandes.map((c) => c.id),
        ),
      ),
    )
    .orderBy(asc(schema.pieces.etiquette));

  return commandes.map((c) => ({
    ...c,
    pieces: pieces.filter((p) => p.commandeId === c.id).map(({ id, etiquette, libelle }) => ({ id, etiquette, libelle })),
  }));
}
