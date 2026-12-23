import Link from "next/link";
import { db } from "@/db";
import { formaterHorodatage } from "@/domain/dates";
import { acteurDe, exigerUtilisateur, lireUtilisateur } from "@/lib/dal";
import { ESPACE_NOTIFICATIONS } from "@/lib/notifications-espaces";
import { mesNotifications, nombreNonLues } from "@/lib/services/notifications";
import type { Role } from "@/domain/commande/machine";
import { Icone, type NomIcone } from "../icone";
import { BoutonToutLire } from "./bouton-tout-lire";

const ICONE: Record<string, NomIcone> = { commande: "sac", incident: "alerte", paiement: "portefeuille", rappel_solde: "portefeuille" };

/** Cloche de l'en-tête : nombre de notifications non lues, lien vers la page de l'espace. */
export async function Cloche() {
  const u = await lireUtilisateur();
  const base = u ? ESPACE_NOTIFICATIONS[u.role] : undefined;
  if (!u || !base) return null;
  const n = await nombreNonLues(db, acteurDe(u));
  const libelle = n === 0 ? "Notifications, aucune non lue" : `Notifications, ${n} non lue${n > 1 ? "s" : ""}`;
  return (
    <Link
      href={`${base}/notifications`}
      aria-label={libelle}
      title={libelle}
      className="relative grid size-11 place-items-center rounded-full text-encre-2 transition-colors hover:bg-coque hover:text-encre"
    >
      <Icone nom="cloche" />
      {n > 0 ? (
        <span aria-hidden="true" className="absolute top-1 right-1 grid min-w-5 place-items-center rounded-full bg-alerte px-1 text-xs leading-5 font-semibold text-surface">
          {n > 99 ? "99+" : n}
        </span>
      ) : null}
    </Link>
  );
}

/** Page « Notifications » d'un espace : les 50 dernières, les non lues mises en avant. */
export async function PageNotifications({ role }: { role: Role }) {
  const u = await exigerUtilisateur([role]);
  const liste = await mesNotifications(db, acteurDe(u));
  const nonLues = liste.filter((x) => !x.lue).length;

  return (
    <div className="mx-auto grid max-w-3xl gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-[clamp(2.25rem,6vw,3.5rem)] leading-none tracking-[-0.02em]">Notifications</h1>
          <p className="mt-3 text-encre-2">{nonLues === 0 ? "Tout est lu." : `${nonLues} non lue${nonLues > 1 ? "s" : ""}.`}</p>
        </div>
        {/* toujours présent : son message de confirmation doit survivre au rechargement de la liste */}
        {liste.length > 0 ? <BoutonToutLire /> : null}
      </div>

      {liste.length === 0 ? (
        <p className="rounded-2xl bg-creux px-5 py-4 text-encre-2 ring-1 ring-trait">Aucune notification pour le moment.</p>
      ) : (
        <ul className="grid gap-2">
          {liste.map((x) => {
            const contenu = (
              <>
                <span className={`grid size-10 shrink-0 place-items-center rounded-full ${x.lue ? "bg-creux text-encre-2" : "bg-accent-doux text-accent"}`}>
                  <Icone nom={ICONE[x.type] ?? "cloche"} />
                </span>
                <span className="grid gap-0.5">
                  <span className="flex flex-wrap items-center gap-2 font-medium">
                    {x.titre}
                    {x.lue ? null : (
                      <span className="rounded-full bg-accent px-2 py-0.5 text-xs font-semibold text-sur-accent">Nouveau</span>
                    )}
                  </span>
                  <span className="text-[0.9375rem] text-encre-2">{x.corps}</span>
                  <time dateTime={x.creeLe.toISOString()} className="text-sm text-encre-2">
                    {formaterHorodatage(x.creeLe)}
                  </time>
                </span>
              </>
            );
            const classe = `flex items-start gap-3 rounded-2xl px-4 py-3 ring-1 ${x.lue ? "bg-surface ring-trait" : "bg-surface ring-accent/40"}`;
            return (
              <li key={x.id}>
                {x.lien ? (
                  <Link href={x.lien} className={`${classe} transition-shadow hover:shadow-fusion`}>
                    {contenu}
                  </Link>
                ) : (
                  <div className={classe}>{contenu}</div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
