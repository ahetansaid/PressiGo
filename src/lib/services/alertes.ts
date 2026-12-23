/**
 * Alertes au responsable (document projet §7), calculées à la lecture : elles disparaissent
 * d'elles-mêmes quand la situation est réglée, sans tâche planifiée ni état à resynchroniser.
 *
 * - commande en retard : date promise dépassée, articles pas encore rendus au partenaire ;
 * - étape bloquée : commande en traitement sans validation depuis plus du délai du pressing ;
 * - incident non résolu : déclaré ou en traitement ;
 * - solde partenaire au-dessus du seuil.
 */
import { and, asc, eq, inArray, lt, sql } from "drizzle-orm";
import * as schema from "@/db/schema";
import type { Etape, StatutCommande } from "@/domain/commande/machine";
import { jourLocal, joursDeRetard } from "@/domain/dates";
import { STATUTS_INCIDENT_OUVERTS, type StatutIncident, type TypeIncident } from "@/domain/incident";
import { colonneExterieure, type BaseDeDonnees } from "./base";
import { comptesPartenaires, type ComptePartenaire } from "./paiements";

/** Statuts où la commande n'est pas encore revenue entre les mains du partenaire. */
const STATUTS_EN_COURS: StatutCommande[] = ["transmise", "en_traitement", "prete"];

export type AlerteRetard = { id: string; numero: string; partenaire: string; statut: StatutCommande; etape: Etape | null; datePromise: string; joursRetard: number };
export type AlerteBlocage = { id: string; numero: string; partenaire: string; etape: Etape; depuis: Date; heures: number };
export type AlerteIncident = { id: string; numero: string; commande: string; type: TypeIncident; statut: StatutIncident; creeLe: Date; jours: number };

export type Alertes = {
  retards: AlerteRetard[];
  blocages: AlerteBlocage[];
  incidents: AlerteIncident[];
  soldes: ComptePartenaire[];
  delaiEtapeBloqueeHeures: number;
  seuil: number;
  total: number;
};

export async function alertesDuPressing(db: BaseDeDonnees, pressingId: string, maintenant: Date = new Date()): Promise<Alertes> {
  const aujourdHui = jourLocal(maintenant);
  const [pressing] = await db
    .select({ delai: schema.pressings.delaiEtapeBloqueeHeures })
    .from(schema.pressings)
    .where(eq(schema.pressings.id, pressingId))
    .limit(1);
  const delai = pressing?.delai ?? 24;
  const limite = new Date(maintenant.getTime() - delai * 3_600_000);

  // dernière validation : le dernier événement de la commande (réception ou étape)
  const derniereValidation = sql<Date>`(select max(${schema.evenementsCommande.creeLe}) from ${schema.evenementsCommande}
    where ${schema.evenementsCommande.commandeId} = ${colonneExterieure(schema.commandes.id)})`;
  const depuis = sql<Date>`coalesce(${derniereValidation}, ${schema.commandes.recueLe})`;

  const [retards, blocages, incidents, { seuil, comptes }] = await Promise.all([
    db
      .select({
        id: schema.commandes.id,
        numero: schema.commandes.numero,
        partenaire: schema.utilisateurs.nom,
        statut: schema.commandes.statut,
        etape: schema.commandes.etape,
        datePromise: schema.commandes.datePromise,
      })
      .from(schema.commandes)
      .innerJoin(schema.utilisateurs, eq(schema.utilisateurs.id, schema.commandes.partenaireId))
      .where(
        and(
          eq(schema.commandes.pressingId, pressingId),
          inArray(schema.commandes.statut, STATUTS_EN_COURS),
          lt(schema.commandes.datePromise, aujourdHui),
        ),
      )
      .orderBy(asc(schema.commandes.datePromise))
      .limit(100),
    db
      .select({
        id: schema.commandes.id,
        numero: schema.commandes.numero,
        partenaire: schema.utilisateurs.nom,
        etape: schema.commandes.etape,
        depuis,
      })
      .from(schema.commandes)
      .innerJoin(schema.utilisateurs, eq(schema.utilisateurs.id, schema.commandes.partenaireId))
      .where(
        and(
          eq(schema.commandes.pressingId, pressingId),
          eq(schema.commandes.statut, "en_traitement"),
          sql`${depuis} < ${limite}`,
        ),
      )
      .orderBy(asc(depuis))
      .limit(100),
    db
      .select({
        id: schema.incidents.id,
        numero: schema.incidents.numero,
        commande: schema.commandes.numero,
        type: schema.incidents.type,
        statut: schema.incidents.statut,
        creeLe: schema.incidents.creeLe,
      })
      .from(schema.incidents)
      .innerJoin(schema.commandes, eq(schema.commandes.id, schema.incidents.commandeId))
      .where(and(eq(schema.incidents.pressingId, pressingId), inArray(schema.incidents.statut, [...STATUTS_INCIDENT_OUVERTS])))
      .orderBy(asc(schema.incidents.creeLe))
      .limit(100),
    comptesPartenaires(db, pressingId),
  ]);

  const r: Alertes = {
    retards: retards.map((c) => ({ ...c, joursRetard: joursDeRetard(c.datePromise, aujourdHui) })),
    blocages: blocages.map((c) => {
      const depuis = new Date(c.depuis);
      return { ...c, etape: c.etape as Etape, depuis, heures: Math.floor((maintenant.getTime() - depuis.getTime()) / 3_600_000) };
    }),
    incidents: incidents.map((i) => ({ ...i, jours: Math.floor((maintenant.getTime() - i.creeLe.getTime()) / 86_400_000) })),
    soldes: comptes.filter((c) => c.situation === "au_dessus"),
    delaiEtapeBloqueeHeures: delai,
    seuil,
    total: 0,
  };
  r.total = r.retards.length + r.blocages.length + r.incidents.length + r.soldes.length;
  return r;
}
