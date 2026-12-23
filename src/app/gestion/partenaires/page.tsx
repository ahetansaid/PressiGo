import type { Metadata } from "next";
import { db } from "@/db";
import { Icone } from "@/components/icone";
import { EtatSituation } from "@/components/paiement/etats";
import { formaterHorodatage } from "@/domain/dates";
import { formaterFCFA } from "@/domain/montants";
import { exigerUtilisateur } from "@/lib/dal";
import { comptesPartenaires } from "@/lib/services/paiements";
import { BoutonRappel } from "./bouton-rappel";

export const metadata: Metadata = { title: "Comptes partenaires" };
export const instant = false; // session vérifiée à chaque navigation : voir ../layout.tsx

export default function PagePartenaires() {
  return <Comptes />;
}

async function Comptes() {
  const u = await exigerUtilisateur(["gestionnaire"]);
  const { seuil, comptes } = await comptesPartenaires(db, u.pressingId);
  const auDessus = comptes.filter((c) => c.situation === "au_dessus").length;
  const totalDu = comptes.reduce((s, c) => s + Math.max(0, c.solde), 0);

  return (
    <div className="mx-auto grid max-w-5xl gap-6">
      <div>
        <h1 className="font-display text-[clamp(2.25rem,6vw,3.5rem)] leading-none tracking-[-0.02em]">Comptes partenaires</h1>
        <p className="mt-3 max-w-[65ch] text-encre-2">
          Ce que chaque partenaire doit au pressing pour les commandes récupérées, moins ses paiements confirmés. Seuil d&apos;alerte :{" "}
          {formaterFCFA(seuil)}.
        </p>
      </div>

      <dl className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl bg-surface px-4 py-3 ring-1 ring-trait">
          <dt className="text-sm text-encre-2">Total dû par les partenaires</dt>
          <dd className="mt-1 font-mono text-xl">{formaterFCFA(totalDu)}</dd>
        </div>
        <div className="rounded-2xl bg-surface px-4 py-3 ring-1 ring-trait">
          <dt className="text-sm text-encre-2">Au-dessus du seuil</dt>
          <dd className="mt-1 flex items-center gap-2 font-mono text-xl">
            {auDessus > 0 ? <Icone nom="alerte" className="size-5 text-alerte" /> : null}
            {auDessus} sur {comptes.length}
          </dd>
        </div>
        <div className="rounded-2xl bg-surface px-4 py-3 ring-1 ring-trait">
          <dt className="text-sm text-encre-2">Paiements à confirmer</dt>
          <dd className="mt-1 font-mono text-xl">{formaterFCFA(comptes.reduce((s, c) => s + c.enAttente, 0))}</dd>
        </div>
      </dl>

      {comptes.length === 0 ? (
        <p className="rounded-2xl bg-creux px-5 py-4 text-encre-2 ring-1 ring-trait">Aucun partenaire dans ce pressing.</p>
      ) : (
        <div className="overflow-x-auto rounded-3xl bg-surface ring-1 ring-trait" role="region" aria-labelledby="titre-tableau" tabIndex={0}>
          <table className="w-full min-w-[44rem] text-left">
            <caption id="titre-tableau" className="px-5 pt-4 text-left text-lg font-semibold">
              Situation par partenaire, du solde le plus élevé au plus faible
            </caption>
            <thead className="text-sm text-encre-2">
              <tr className="border-b border-trait">
                <th scope="col" className="px-5 py-3 font-medium">Partenaire</th>
                <th scope="col" className="px-3 py-3 text-right font-medium">Dû (récupéré)</th>
                <th scope="col" className="px-3 py-3 text-right font-medium">Payé (confirmé)</th>
                <th scope="col" className="px-3 py-3 text-right font-medium">Solde</th>
                <th scope="col" className="px-3 py-3 text-right font-medium">À confirmer</th>
                <th scope="col" className="px-5 py-3 font-medium">Situation</th>
              </tr>
            </thead>
            <tbody>
              {comptes.map((c) => (
                <tr key={c.id} className="border-b border-trait last:border-0">
                  <th scope="row" className="px-5 py-3 font-normal">
                    <span className="block font-medium">
                      {c.nom}
                      {c.actif ? null : <span className="ml-2 text-sm font-normal text-encre-2">(compte désactivé)</span>}
                    </span>
                    <span className="block text-sm text-encre-2">
                      {c.zone ? `${c.zone} · ` : ""}
                      {c.dernierPaiement ? (
                        <>
                          dernier paiement le <time dateTime={c.dernierPaiement.toISOString()}>{formaterHorodatage(c.dernierPaiement)}</time>
                        </>
                      ) : (
                        "aucun paiement confirmé"
                      )}
                    </span>
                  </th>
                  <td className="px-3 py-3 text-right font-mono">{formaterFCFA(c.totalDu)}</td>
                  <td className="px-3 py-3 text-right font-mono">{formaterFCFA(c.confirme)}</td>
                  <td className="px-3 py-3 text-right font-mono font-semibold">
                    {c.solde < 0 ? `avance ${formaterFCFA(-c.solde)}` : formaterFCFA(c.solde)}
                  </td>
                  <td className="px-3 py-3 text-right font-mono">{c.enAttente > 0 ? formaterFCFA(c.enAttente) : "—"}</td>
                  <td className="px-5 py-3">
                    <EtatSituation situation={c.situation} />
                    {c.solde > 0 && c.actif ? <BoutonRappel partenaireId={c.id} nom={c.nom} /> : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
