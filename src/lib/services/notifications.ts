/**
 * Notifications in-app (ADR-001 : V1 = table + rafraîchissement ; SMS/WhatsApp en V2).
 * Chaque lecture est filtrée sur le destinataire ET le pressing : on ne lit que les siennes.
 */
import { and, count, desc, eq, isNull } from "drizzle-orm";
import * as schema from "@/db/schema";
import type { Acteur, Role } from "@/domain/commande/machine";
import type { BaseDeDonnees, Executeur } from "./base";

export type TypeNotification = "commande" | "incident" | "paiement" | "rappel_solde";

export type NouvelleNotification = {
  pressingId: string;
  destinataireId: string;
  type: TypeNotification;
  titre: string;
  corps: string;
  /** chemin interne uniquement (commence par « / ») */
  lien: string | null;
};

const lienInterne = (lien: string | null) => (lien && lien.startsWith("/") && !lien.startsWith("//") ? lien : null);

export async function notifier(ex: Executeur, n: NouvelleNotification): Promise<void> {
  await ex.insert(schema.notifications).values({ ...n, titre: n.titre.slice(0, 160), corps: n.corps.slice(0, 500), lien: lienInterne(n.lien) });
}

/** Prévient toutes les personnes ACTIVES d'un rôle dans le pressing (ex. : les gestionnaires). */
export async function notifierRole(ex: Executeur, role: Role, n: Omit<NouvelleNotification, "destinataireId">): Promise<number> {
  const personnes = await ex
    .select({ id: schema.utilisateurs.id })
    .from(schema.utilisateurs)
    .where(and(eq(schema.utilisateurs.pressingId, n.pressingId), eq(schema.utilisateurs.role, role), eq(schema.utilisateurs.actif, true)));
  for (const p of personnes) await notifier(ex, { ...n, destinataireId: p.id });
  return personnes.length;
}

export type Notification = {
  id: string;
  type: string;
  titre: string;
  corps: string;
  lien: string | null;
  lue: boolean;
  creeLe: Date;
};

const deMoi = (a: Acteur) => and(eq(schema.notifications.destinataireId, a.id), eq(schema.notifications.pressingId, a.pressingId));

export async function mesNotifications(db: BaseDeDonnees, acteur: Acteur, limite = 50): Promise<Notification[]> {
  const lignes = await db
    .select({
      id: schema.notifications.id,
      type: schema.notifications.type,
      titre: schema.notifications.titre,
      corps: schema.notifications.corps,
      lien: schema.notifications.lien,
      lueLe: schema.notifications.lueLe,
      creeLe: schema.notifications.creeLe,
    })
    .from(schema.notifications)
    .where(deMoi(acteur))
    .orderBy(desc(schema.notifications.creeLe))
    .limit(limite);
  return lignes.map(({ lueLe, ...n }) => ({ ...n, lue: lueLe !== null }));
}

export async function nombreNonLues(db: BaseDeDonnees, acteur: Acteur): Promise<number> {
  const [r] = await db
    .select({ n: count() })
    .from(schema.notifications)
    .where(and(deMoi(acteur), isNull(schema.notifications.lueLe)));
  return r?.n ?? 0;
}

/** Marque comme lues toutes MES notifications non lues ; renvoie leur nombre. */
export async function marquerToutesLues(db: BaseDeDonnees, acteur: Acteur): Promise<number> {
  const maj = await db
    .update(schema.notifications)
    .set({ lueLe: new Date() })
    .where(and(deMoi(acteur), isNull(schema.notifications.lueLe)))
    .returning({ id: schema.notifications.id });
  return maj.length;
}
