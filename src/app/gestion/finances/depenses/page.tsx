import type { Metadata } from "next";
import { db } from "@/db";
import { ChoixPeriode } from "@/components/gestion/choix-periode";
import { OngletsFinances } from "@/components/gestion/onglets-finances";
import { Icone } from "@/components/icone";
import { formaterHorodatage, formaterJour, jourLocal } from "@/domain/dates";
import { CATEGORIES_DEPENSE, LIBELLE_COURT_CATEGORIE, lirePeriode } from "@/domain/finances";
import { formaterFCFA } from "@/domain/montants";
import { exigerUtilisateur } from "@/lib/dal";
import { depensesDeLaPeriode } from "@/lib/services/finances";
import { FormulaireDepense } from "./formulaire-depense";

export const metadata: Metadata = { title: "Dépenses et achats" };
export const instant = false; // session vérifiée à chaque navigation : voir ../../layout.tsx

export default function PageDepenses({ searchParams }: PageProps<"/gestion/finances/depenses">) {
  return <Depenses searchParams={searchParams} />;
}

async function Depenses({ searchParams }: { searchParams: PageProps<"/gestion/finances/depenses">["searchParams"] }) {
  const u = await exigerUtilisateur(["gestionnaire"]);
  const params = await searchParams;
  const aujourdHui = jourLocal();
  const { periode, erreur } = lirePeriode(params.du, params.au, aujourdHui);
  const { depenses, total, parCategorie, tronque } = await depensesDeLaPeriode(db, u.pressingId, periode);

  return (
    <div className="mx-auto grid max-w-5xl gap-6">
      <div>
        <h1 className="font-display text-[clamp(2.25rem,6vw,3.5rem)] leading-none tracking-[-0.02em]">Dépenses et achats</h1>
        <p className="mt-3 max-w-[65ch] text-encre-2">
          Enregistrez chaque sortie d&apos;argent du pressing : lessive, électricité, réparations… Elles apparaissent dans les mouvements et la trésorerie.
        </p>
      </div>

      <OngletsFinances actif="depenses" periode={periode} />

      <section aria-labelledby="titre-saisie" className="grid gap-4 rounded-3xl bg-surface p-5 ring-1 ring-trait">
        <h2 id="titre-saisie" className="flex items-center gap-2 text-xl font-semibold">
          <Icone nom="plus" /> Nouvelle dépense
        </h2>
        <FormulaireDepense aujourdHui={aujourdHui} />
      </section>

      <ChoixPeriode chemin="/gestion/finances/depenses" periode={periode} aujourdHui={aujourdHui} erreur={erreur} />

      <section aria-labelledby="titre-liste" className="grid gap-3">
        <h2 id="titre-liste" className="text-xl font-semibold">
          Dépenses de la période · {formaterFCFA(total)}
        </h2>
        <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {CATEGORIES_DEPENSE.map((c) => (
            <div key={c} className="rounded-2xl bg-creux px-4 py-3 ring-1 ring-trait">
              <dt className="text-sm text-encre-2">{LIBELLE_COURT_CATEGORIE[c]}</dt>
              <dd className="mt-1 font-mono text-lg">{formaterFCFA(parCategorie[c])}</dd>
            </div>
          ))}
        </dl>
        {tronque ? (
          <p role="status" className="flex items-start gap-2 rounded-2xl bg-attente-fond px-4 py-3 text-attente">
            <Icone nom="alerte" className="mt-0.5 size-5" />
            <span>Seules les 500 dépenses les plus récentes sont listées ; les totaux couvrent toute la période.</span>
          </p>
        ) : null}
        {depenses.length === 0 ? (
          <p className="rounded-2xl bg-creux px-5 py-4 text-encre-2 ring-1 ring-trait">Aucune dépense sur cette période.</p>
        ) : (
          <ul className="grid gap-2">
            {depenses.map((d) => (
              <li key={d.id} className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1 rounded-2xl bg-surface px-4 py-3 ring-1 ring-trait">
                <div className="grid gap-0.5">
                  <span className="font-medium">{d.libelle}</span>
                  <span className="text-sm text-encre-2">
                    <time dateTime={d.dateDepense}>{formaterJour(d.dateDepense)}</time> · {LIBELLE_COURT_CATEGORIE[d.categorie]} · saisi par {d.saisiPar} le{" "}
                    <time dateTime={d.creeLe.toISOString()}>{formaterHorodatage(d.creeLe)}</time>
                  </span>
                </div>
                <span className="font-mono text-lg">{formaterFCFA(d.montant)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
