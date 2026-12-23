import Link from "next/link";
import { Icone } from "../icone";
import { CLASSE_CHAMP } from "../partenaire/formulaire-client";
import { formaterJourLong } from "@/domain/dates";
import { periodesRapides, type Periode } from "@/domain/finances";

/**
 * Choix de la période : raccourcis et dates libres. Formulaire GET ordinaire, utilisable sans
 * JavaScript ; la période vit dans l'adresse (lien partageable, bouton « précédent » fiable).
 */
export function ChoixPeriode({ chemin, periode, aujourdHui, erreur }: { chemin: string; periode: Periode; aujourdHui: string; erreur: string | null }) {
  const rapides = periodesRapides(aujourdHui);
  return (
    <section aria-labelledby="titre-periode" className="grid gap-4 rounded-3xl bg-surface p-5 ring-1 ring-trait">
      <h2 id="titre-periode" className="text-lg font-semibold">
        Période : du {formaterJourLong(periode.du)} au {formaterJourLong(periode.au)}
      </h2>

      {erreur ? (
        <p role="alert" className="flex items-start gap-2 rounded-2xl bg-attente-fond px-4 py-3 text-attente">
          <Icone nom="alerte" className="mt-0.5 size-5" />
          <span>{erreur}</span>
        </p>
      ) : null}

      <ul className="flex flex-wrap gap-2" aria-label="Périodes rapides">
        {rapides.map((r) => {
          const actif = r.periode.du === periode.du && r.periode.au === periode.au;
          return (
            <li key={r.cle}>
              <Link
                href={`${chemin}?du=${r.periode.du}&au=${r.periode.au}`}
                aria-current={actif ? "true" : undefined}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 font-medium ring-1 ring-trait hover:bg-coque aria-[current]:bg-accent-doux aria-[current]:ring-2 aria-[current]:ring-accent"
              >
                {actif ? <Icone nom="check" className="size-4" /> : null}
                {r.libelle}
              </Link>
            </li>
          );
        })}
      </ul>

      <form action={chemin} method="get" className="flex flex-wrap items-end gap-3">
        <div className="grid gap-1.5">
          <label htmlFor="periode-du" className="font-medium">
            Du
          </label>
          <input id="periode-du" type="date" name="du" required defaultValue={periode.du} max={aujourdHui} className={CLASSE_CHAMP} />
        </div>
        <div className="grid gap-1.5">
          <label htmlFor="periode-au" className="font-medium">
            Au
          </label>
          <input id="periode-au" type="date" name="au" required defaultValue={periode.au} className={CLASSE_CHAMP} />
        </div>
        <button type="submit" className="inline-flex min-h-12 items-center gap-2 rounded-full px-5 font-semibold ring-1 ring-trait hover:bg-coque">
          <Icone nom="calendrier" />
          Afficher cette période
        </button>
      </form>
    </section>
  );
}
