"use server";

/**
 * Changement de mot de passe par la personne elle-même. Seule action ouverte à une session dont
 * le mot de passe est provisoire. Better Auth vérifie l'actuel, enregistre le nouveau et ferme les
 * autres sessions ; on lève ensuite l'obligation de changement.
 */
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { changementMotDePasseSchema } from "@/domain/admin";
import { ESPACE_PAR_ROLE } from "@/domain/roles";
import { auth } from "@/lib/auth";
import { acteurDe, lireSessionPourMotDePasse } from "@/lib/dal";
import { marquerMotDePasseChange } from "@/lib/services/admin";
import { compterEchec, effacer, estBloque } from "@/lib/services/limites";

export type EtatMotDePasse = { ok: false; message: string; champ?: string } | null;

/** 5 échecs par quart d'heure : une session volée ne sert pas à deviner le mot de passe actuel. */
const LIMITE = { essais: 5, fenetreMs: 15 * 60_000 };

export async function changerMotDePasse(_precedent: EtatMotDePasse, fd: FormData): Promise<EtatMotDePasse> {
  const s = await lireSessionPourMotDePasse();
  if (!s) return { ok: false, message: "Votre session a expiré. Reconnectez-vous puis recommencez." };
  const cle = `mot-de-passe:${s.utilisateur.id}`;
  if (await estBloque(db, cle, LIMITE)) {
    return { ok: false, message: "Trop d'essais avec un mot de passe actuel incorrect. Patientez un quart d'heure, ou demandez à l'administrateur un nouveau mot de passe." };
  }

  const v = changementMotDePasseSchema.safeParse({
    actuel: String(fd.get("actuel") ?? ""),
    nouveau: String(fd.get("nouveau") ?? ""),
    confirmation: String(fd.get("confirmation") ?? ""),
  });
  if (!v.success) {
    const i = v.error.issues[0];
    return { ok: false, message: i?.message ?? "Saisie invalide.", champ: typeof i?.path[0] === "string" ? i.path[0] : undefined };
  }

  try {
    await auth.api.changePassword({
      body: { currentPassword: v.data.actuel, newPassword: v.data.nouveau, revokeOtherSessions: true },
      headers: await headers(),
    });
  } catch (e) {
    // erreur Better Auth : le code est dans body.code (INVALID_PASSWORD, PASSWORD_TOO_SHORT…)
    const code = (e as { body?: { code?: unknown } })?.body?.code;
    if (code === "INVALID_PASSWORD") {
      await compterEchec(db, cle, LIMITE);
      return { ok: false, message: "Mot de passe actuel incorrect. Pour un premier accès, c'est celui donné par l'administrateur.", champ: "actuel" };
    }
    if (code === "PASSWORD_TOO_SHORT") {
      return { ok: false, message: "Le nouveau mot de passe doit contenir au moins 10 caractères.", champ: "nouveau" };
    }
    throw e;
  }

  await effacer(db, cle);
  await marquerMotDePasseChange(db, acteurDe(s.utilisateur));
  redirect(`${ESPACE_PAR_ROLE[s.utilisateur.role]}?mot-de-passe=change`);
}
