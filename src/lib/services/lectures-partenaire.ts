/**
 * Lectures de l'espace partenaire. Chaque requête porte elle-même le filtre
 * pressing + propriétaire : un identifiant deviné dans l'URL ne donne rien.
 * Les fonctions renvoient des objets réduits à ce que l'écran affiche.
 */
import { and, asc, desc, eq, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { z } from "zod";
import * as schema from "@/db/schema";
import type { Etape, StatutCommande } from "@/domain/commande/machine";
import { colonneExterieure, type BaseDeDonnees } from "./base";

export type Proprietaire = { id: string; pressingId: string };

export type VueCommande = "en_cours" | "pretes" | "terminees";
export const STATUTS_PAR_VUE: Record<VueCommande, StatutCommande[]> = {
  en_cours: ["transmise", "en_traitement"],
  pretes: ["prete", "remise_partenaire"],
  terminees: ["cloturee", "annulee"],
};

export type ResumeCommande = {
  id: string;
  numero: string;
  statut: StatutCommande;
  etape: Etape | null;
  datePromise: string;
  montantClient: number;
  client: string;
  quartier: string | null;
  articles: number;
};

export async function listerCommandes(db: BaseDeDonnees, p: Proprietaire): Promise<ResumeCommande[]> {
  return db
    .select({
      id: schema.commandes.id,
      numero: schema.commandes.numero,
      statut: schema.commandes.statut,
      etape: schema.commandes.etape,
      datePromise: schema.commandes.datePromise,
      montantClient: schema.commandes.montantClient,
      client: schema.clients.nom,
      quartier: schema.clients.quartier,
      articles: sql<number>`(select count(*)::int from ${schema.pieces} where ${schema.pieces.commandeId} = ${colonneExterieure(schema.commandes.id)})`,
    })
    .from(schema.commandes)
    .innerJoin(schema.clients, eq(schema.clients.id, schema.commandes.clientId))
    .where(and(eq(schema.commandes.pressingId, p.pressingId), eq(schema.commandes.partenaireId, p.id)))
    .orderBy(desc(schema.commandes.creeLe))
    .limit(200);
}

export type DetailCommande = {
  id: string;
  numero: string;
  statut: StatutCommande;
  etape: Etape | null;
  datePromise: string;
  observations: string | null;
  montantClient: number;
  montantPressing: number;
  creeLe: Date;
  client: { nom: string; telephone: string; quartier: string | null };
  lignes: { libelle: string; quantite: number; prixClientUnitaire: number; prixPressingUnitaire: number }[];
  /** `ecartReception` : ce que l'atelier a constaté au comptoir, null si l'article était conforme ou pas encore reçu. */
  pieces: { id: string; etiquette: string; libelle: string; ecartReception: string | null }[];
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

export async function lireCommande(db: BaseDeDonnees, p: Proprietaire, commandeId: string): Promise<DetailCommande | null> {
  if (!z.uuid().safeParse(commandeId).success) return null;

  const [c] = await db
    .select({
      id: schema.commandes.id,
      numero: schema.commandes.numero,
      statut: schema.commandes.statut,
      etape: schema.commandes.etape,
      datePromise: schema.commandes.datePromise,
      observations: schema.commandes.observations,
      montantClient: schema.commandes.montantClient,
      montantPressing: schema.commandes.montantPressing,
      creeLe: schema.commandes.creeLe,
      clientNom: schema.clients.nom,
      clientTelephone: schema.clients.telephone,
      clientQuartier: schema.clients.quartier,
    })
    .from(schema.commandes)
    .innerJoin(schema.clients, eq(schema.clients.id, schema.commandes.clientId))
    .where(
      and(
        eq(schema.commandes.id, commandeId),
        eq(schema.commandes.pressingId, p.pressingId),
        eq(schema.commandes.partenaireId, p.id),
      ),
    )
    .limit(1);
  if (!c) return null;

  const auteur = alias(schema.utilisateurs, "auteur");
  const [lignes, pieces, ecarts, evenements] = await Promise.all([
    db
      .select({
        libelle: schema.lignesCommande.libelle,
        quantite: schema.lignesCommande.quantite,
        prixClientUnitaire: schema.lignesCommande.prixClientUnitaire,
        prixPressingUnitaire: schema.lignesCommande.prixPressingUnitaire,
      })
      .from(schema.lignesCommande)
      .where(eq(schema.lignesCommande.commandeId, c.id)),
    db
      .select({ id: schema.pieces.id, etiquette: schema.pieces.etiquette, libelle: schema.lignesCommande.libelle })
      .from(schema.pieces)
      .innerJoin(schema.lignesCommande, eq(schema.lignesCommande.id, schema.pieces.ligneId))
      .where(eq(schema.pieces.commandeId, c.id))
      .orderBy(asc(schema.pieces.etiquette)),
    db
      .select({ pieceId: schema.controlePieces.pieceId, commentaire: schema.controlePieces.commentaire })
      .from(schema.controlePieces)
      .innerJoin(schema.controles, eq(schema.controles.id, schema.controlePieces.controleId))
      .where(
        and(
          eq(schema.controles.commandeId, c.id),
          eq(schema.controles.type, "reception"),
          eq(schema.controlePieces.verdict, "ecart"),
        ),
      ),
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

  return {
    id: c.id,
    numero: c.numero,
    statut: c.statut,
    etape: c.etape,
    datePromise: c.datePromise,
    observations: c.observations,
    montantClient: c.montantClient,
    montantPressing: c.montantPressing,
    creeLe: c.creeLe,
    client: { nom: c.clientNom, telephone: c.clientTelephone, quartier: c.clientQuartier },
    lignes,
    pieces: pieces.map((piece) => ({
      ...piece,
      ecartReception: ecarts.find((e) => e.pieceId === piece.id)?.commentaire ?? null,
    })),
    evenements,
  };
}

export type ResumeClient = { id: string; nom: string; telephone: string; quartier: string | null; commandes: number };

export async function listerClients(db: BaseDeDonnees, p: Proprietaire): Promise<ResumeClient[]> {
  return db
    .select({
      id: schema.clients.id,
      nom: schema.clients.nom,
      telephone: schema.clients.telephone,
      quartier: schema.clients.quartier,
      commandes: sql<number>`(select count(*)::int from ${schema.commandes} where ${schema.commandes.clientId} = ${colonneExterieure(schema.clients.id)})`,
    })
    .from(schema.clients)
    .where(and(eq(schema.clients.pressingId, p.pressingId), eq(schema.clients.partenaireId, p.id)))
    .orderBy(asc(schema.clients.nom))
    .limit(1000);
}

export type ArticleProposé = { id: string; nom: string; prixClient: number; prixPressing: number };

/** Catalogue actif du pressing : la marge du partenaire (prix client − prix pressing) lui est visible. */
export async function catalogueActif(db: BaseDeDonnees, pressingId: string): Promise<ArticleProposé[]> {
  return db
    .select({
      id: schema.articlesCatalogue.id,
      nom: schema.articlesCatalogue.nom,
      prixClient: schema.articlesCatalogue.prixClient,
      prixPressing: schema.articlesCatalogue.prixPressing,
    })
    .from(schema.articlesCatalogue)
    .where(and(eq(schema.articlesCatalogue.pressingId, pressingId), eq(schema.articlesCatalogue.actif, true)))
    .orderBy(asc(schema.articlesCatalogue.nom));
}

export async function delaiStandardHeures(db: BaseDeDonnees, pressingId: string): Promise<number> {
  const [p] = await db
    .select({ h: schema.pressings.delaiStandardHeures })
    .from(schema.pressings)
    .where(eq(schema.pressings.id, pressingId))
    .limit(1);
  return p?.h ?? 48;
}
