"use server";

/**
 * Notifications : action commune aux espaces. Elle relit la session (DAL) et ne touche
 * que les notifications de la personne connectée, dans son pressing.
 */
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { acteurDe, lireUtilisateur } from "@/lib/dal";
import { marquerToutesLues } from "@/lib/services/notifications";
import { ESPACE_NOTIFICATIONS } from "@/lib/notifications-espaces";

export type EtatLecture = { ok: boolean; message: string } | null;

export async function toutMarquerLu(): Promise<EtatLecture> {
  const u = await lireUtilisateur();
  if (!u) return { ok: false, message: "Votre session a expiré. Reconnectez-vous puis recommencez." };
  const n = await marquerToutesLues(db, acteurDe(u));
  const base = ESPACE_NOTIFICATIONS[u.role];
  // la cloche de l'en-tête est sur toutes les pages de l'espace
  if (base) revalidatePath(base, "layout");
  return { ok: true, message: n === 0 ? "Rien de nouveau : tout était déjà lu." : `${n} notification${n > 1 ? "s" : ""} marquée${n > 1 ? "s" : ""} comme lue${n > 1 ? "s" : ""}.` };
}
