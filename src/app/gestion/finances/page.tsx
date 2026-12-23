import type { Metadata } from "next";
import { db } from "@/db";
import { ChoixPeriode } from "@/components/gestion/choix-periode";
import { OngletsFinances } from "@/components/gestion/onglets-finances";
import { Icone } from "@/components/icone";
import { formaterHorodatage, formaterJour, jourLocal } from "@/domain/dates";
import { lirePeriode } from "@/domain/finances";
import { formaterFCFA } from "@/domain/montants";
import { exigerUtilisateur } from "@/lib/dal";
import { mouvementsDeLaPeriode, situationFinanciere, type Mouvement } from "@/lib/services/finances";

export const metadata: Metadata = { title: "Finances" };
export const instant = false; // session vérifiée à chaque navigation : voir ../layout.tsx

export default function PageFinances({ searchParams }: PageProps<"/gestion/finances">) {
  return <Finances searchParams={searchParams} />;
}

const NATURE: Record<Mouvement["nature"], string> = { paiement: "Paiement partenaire", depense: "Dépense", indemnisation: "Indemnisation" };

async function Finances({ searchParams }: { searchParams: PageProps<"/gestion/finances">["searchParams"] }) {
  const u = await exigerUtilisateur(["gestionnaire"]);
  const params = await searchParams;
  const aujourdHui = jourLocal();
  const { periode, erreur } = lirePeriode(params.du, params.au, aujourdHui);
  const [s, { mouvements, tronque }] = await Promise.all([situationFinanciere(db, u.pressingId, periode), mouvementsDeLaPeriode(db, u.pressingId, periode)]);

  return (
    <div className="mx-auto grid max-w-5xl gap-6">
      <div>
        <h1 className="font-display text-[clamp(2.25rem,6vw,3.5rem)] leading-none tracking-[-0.02em]">Finances</h1>
        <p className="mt-3 max-w-[65ch] text-encre-2">
          Ce qui est entré et sorti sur la période. Les montants viennent des commandes et des paiements confirmés : rien n&apos;est encaissé par la
          plateforme.
        </p>
      </div>

      <OngletsFinances actif="situation" periode={periode} />
      <ChoixPeriode chemin="/gestion/finances" periode={periode} aujourdHui={aujourdHui} erreur={erreur} />

      <section aria-labelledby="titre-situation" className="grid gap-3">
        <h2 id="titre-situation" className="text-xl font-semibold">
          Situation de la période
        </h2>
        <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Chiffre terme="Encaissé" aide="paiements confirmés" valeur={s.encaisse} />
          <Chiffre terme="Dépenses" aide="achats saisis" valeur={s.depenses} signe="−" />
          <Chiffre terme="Indemnisations" aide="incidents indemnisés" valeur={s.indemnisations} signe="−" />
          <div className="rounded-2xl bg-surface px-4 py-3 ring-2 ring-encre">
            <dt className="text-sm text-encre-2">
              Trésorerie <span className="block">encaissé moins sorties</span>
            </dt>
            <dd className="mt-1 flex items-center gap-2 font-mono text-xl">
              <Icone nom={s.tresorerie >= 0 ? "check" : "alerte"} className={`size-5 ${s.tresorerie >= 0 ? "text-ok" : "text-alerte"}`} />
              {s.tresorerie < 0 ? "− " : ""}
              {formaterFCFA(Math.abs(s.tresorerie))}
              <span className="sr-only">{s.tresorerie >= 0 ? "(positive)" : "(négative)"}</span>
            </dd>
          </div>
        </dl>
        <dl className="grid gap-3 sm:grid-cols-3">
          <Chiffre terme="Facturé aux partenaires" aide="commandes récupérées sur la période" valeur={s.facture} discret />
          <Chiffre terme="Reste dû aujourd'hui" aide="par l'ensemble des partenaires" valeur={s.resteDu} discret />
          <Chiffre terme="Avances détenues" aide="payées d'avance par des partenaires" valeur={s.avances} discret />
        </dl>
      </section>

      <section aria-labelledby="titre-mouvements" className="grid gap-3">
        <h2 id="titre-mouvements" className="text-xl font-semibold">
          Mouvements · {mouvements.length}
        </h2>
        {tronque ? (
          <p role="status" className="flex items-start gap-2 rounded-2xl bg-attente-fond px-4 py-3 text-attente">
            <Icone nom="alerte" className="mt-0.5 size-5" />
            <span>Seuls les 500 mouvements les plus récents sont listés. Les totaux ci-dessus couvrent toute la période ; choisissez une période plus courte pour tout voir.</span>
          </p>
        ) : null}
        {mouvements.length === 0 ? (
          <p className="rounded-2xl bg-creux px-5 py-4 text-encre-2 ring-1 ring-trait">Aucun mouvement sur cette période.</p>
        ) : (
          <div className="overflow-x-auto rounded-3xl bg-surface ring-1 ring-trait" role="region" aria-labelledby="legende-mouvements" tabIndex={0}>
            <table className="w-full min-w-[40rem] text-left">
              <caption id="legende-mouvements" className="sr-only">
                Mouvements de la période, du plus récent au plus ancien
              </caption>
              <thead className="text-sm text-encre-2">
                <tr className="border-b border-trait">
                  <th scope="col" className="px-5 py-3 font-medium">Date</th>
                  <th scope="col" className="px-3 py-3 font-medium">Sens</th>
                  <th scope="col" className="px-3 py-3 font-medium">Mouvement</th>
                  <th scope="col" className="px-5 py-3 text-right font-medium">Montant</th>
                </tr>
              </thead>
              <tbody>
                {mouvements.map((m) => (
                  <tr key={m.cle} className="border-b border-trait last:border-0">
                    <td className="px-5 py-3 whitespace-nowrap text-encre-2">
                      {m.instant ? <time dateTime={m.instant.toISOString()}>{formaterHorodatage(m.instant)}</time> : <time dateTime={m.jour}>{formaterJour(m.jour)}</time>}
                    </td>
                    <td className="px-3 py-3">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-sm font-medium ${m.sens === "entree" ? "bg-ok-fond text-ok" : "bg-attente-fond text-attente"}`}
                      >
                        <Icone nom={m.sens === "entree" ? "plus" : "moins"} className="size-4" />
                        {m.sens === "entree" ? "Entrée" : "Sortie"}
                      </span>
                    </td>
                    <th scope="row" className="px-3 py-3 font-normal">
                      <span className="block font-medium">{m.libelle}</span>
                      <span className="block text-sm text-encre-2">
                        {NATURE[m.nature]}
                        {m.detail ? ` · ${m.detail}` : ""}
                      </span>
                    </th>
                    <td className="px-5 py-3 text-right font-mono whitespace-nowrap">
                      {m.sens === "sortie" ? "− " : "+ "}
                      {formaterFCFA(m.montant)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

function Chiffre({ terme, aide, valeur, signe, discret = false }: { terme: string; aide: string; valeur: number; signe?: string; discret?: boolean }) {
  return (
    <div className={`rounded-2xl px-4 py-3 ring-1 ring-trait ${discret ? "bg-creux" : "bg-surface"}`}>
      <dt className="text-sm text-encre-2">
        {terme} <span className="block">{aide}</span>
      </dt>
      <dd className="mt-1 font-mono text-xl">
        {signe && valeur > 0 ? `${signe} ` : ""}
        {formaterFCFA(valeur)}
      </dd>
    </div>
  );
}
