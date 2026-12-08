import { Icone, type NomIcone } from "../icone";
import { LIBELLE_ETAPE } from "../partenaire/etat-commande";
import { formaterHorodatage } from "@/domain/dates";
import type { Etape, StatutCommande } from "@/domain/commande/machine";

export const ICONE_ETAPE: Record<Etape, NomIcone> = {
  etiquetage: "etiquette",
  lavage: "goutte",
  tri: "tri",
  repassage: "fer",
  rangement: "boite",
};

export type EvenementSuivi = {
  action: string;
  versStatut: StatutCommande;
  deEtape: Etape | null;
  ecarts: number;
  observation: string | null;
  auteur: string;
  creeLe: Date;
};

export function presenterEvenement(e: EvenementSuivi): { libelle: string; icone: NomIcone } {
  switch (e.action) {
    case "creer":
      return { libelle: "Commande transmise au pressing", icone: "check" };
    case "receptionner":
      return {
        libelle:
          e.ecarts > 0
            ? `Reçue et vérifiée · ${e.ecarts} écart${e.ecarts > 1 ? "s" : ""} constaté${e.ecarts > 1 ? "s" : ""}`
            : "Reçue et vérifiée, tout est conforme",
        icone: "main",
      };
    case "valider_etape":
      return e.versStatut === "prete"
        ? { libelle: "Rangement terminé : commande prête", icone: "boite" }
        : // les cinq étapes sont au masculin (l'étiquetage, le lavage, le tri…)
          { libelle: `${e.deEtape ? LIBELLE_ETAPE[e.deEtape] : "Étape"} terminé`, icone: e.deEtape ? ICONE_ETAPE[e.deEtape] : "check" };
    case "reporter":
      return { libelle: "Étiquetage reporté", icone: "horloge" };
    case "recuperer":
      return { libelle: "Récupérée au pressing, articles vérifiés", icone: "sac" };
    case "remettre_client":
      return { libelle: "Remise au client", icone: "check" };
    case "annuler":
      return { libelle: "Commande annulée", icone: "moins" };
    default:
      return { libelle: e.action, icone: "check" };
  }
}

/** Frise chronologique : qui a fait quoi, et quand. `enCours` ajoute l'étape en cours à la fin. */
export function Suivi({ evenements, enCours }: { evenements: EvenementSuivi[]; enCours?: Etape | null }) {
  return (
    <ol className="grid gap-3">
      {evenements.map((e, i) => {
        const p = presenterEvenement(e);
        return (
          <li key={i} className="flex gap-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-ok-fond text-ok">
              <Icone nom={p.icone} className="size-4" />
            </span>
            <div className="flex-1">
              <p className="font-medium">{p.libelle}</p>
              <p className="text-sm text-encre-2">
                Par {e.auteur} · <time dateTime={e.creeLe.toISOString()}>{formaterHorodatage(e.creeLe)}</time>
              </p>
              {e.observation ? <p className="mt-0.5 text-sm text-encre-2">« {e.observation} »</p> : null}
            </div>
          </li>
        );
      })}
      {enCours ? (
        <li className="flex gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-accent-doux text-accent">
            <Icone nom="horloge" className="size-4" />
          </span>
          <p className="flex-1 self-center font-medium">{LIBELLE_ETAPE[enCours]} en cours</p>
        </li>
      ) : null}
    </ol>
  );
}
