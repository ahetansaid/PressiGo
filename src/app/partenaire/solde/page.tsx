import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/db";
import { Icone } from "@/components/icone";
import { EtatPaiement, EtatReglement } from "@/components/paiement/etats";
import { formaterHorodatage } from "@/domain/dates";
import { formaterFCFA } from "@/domain/montants";
import { LIBELLE_MODE_PAIEMENT } from "@/domain/paiement";
import { exigerUtilisateur } from "@/lib/dal";
import { compteDuPartenaire } from "@/lib/services/paiements";
import { FormulairePaiement } from "./formulaire-paiement";

export const metadata: Metadata = { title: "Mon solde" };
export const instant = false; // session vérifiée à chaque navigation : voir ../layout.tsx

export default function PageSolde() {
  return <Solde />;
}

async function Solde() {
  const u = await exigerUtilisateur(["partenaire"]);
  const c = await compteDuPartenaire(db, u.pressingId, u.id);
  const aRegler = c.commandes.filter((x) => x.reglement !== "paye");

  return (
    <div className="mx-auto grid max-w-3xl gap-8">
      <div>
        <h1 className="font-display text-[clamp(2.25rem,6vw,3.5rem)] leading-none tracking-[-0.02em]">Mon solde</h1>
        <p className="mt-3 max-w-[65ch] text-encre-2">
          Ce que vous devez au pressing pour les commandes récupérées. Vous réglez en dehors de l&apos;application, puis vous déclarez le
          versement ici : il compte dès que le gestionnaire l&apos;a constaté.
        </p>
      </div>

      <section aria-labelledby="titre-situation" className="coque">
        <div className="coeur grid gap-5 p-6 sm:p-7">
          <h2 id="titre-situation" className="sr-only">
            Situation
          </h2>
          <div>
            <p className="text-encre-2">{c.solde > 0 ? "Reste à régler au pressing" : c.solde < 0 ? "Avance en votre faveur" : "Vous êtes à jour"}</p>
            <p className="mt-1 font-mono text-[clamp(2.25rem,8vw,3.25rem)] leading-none">{formaterFCFA(Math.abs(c.solde))}</p>
          </div>
          {c.solde > c.seuil ? (
            <p role="note" className="flex items-start gap-2 rounded-2xl bg-alerte-fond px-4 py-3 text-alerte">
              <Icone nom="alerte" className="mt-0.5 size-5" />
              <span>
                Votre solde dépasse le seuil fixé par le pressing ({formaterFCFA(c.seuil)}). Pensez à régler rapidement.
              </span>
            </p>
          ) : null}
          <dl className="grid gap-3 sm:grid-cols-3">
            <Chiffre libelle="Total des commandes récupérées" valeur={c.totalDu} />
            <Chiffre libelle="Paiements confirmés" valeur={c.confirme} />
            <Chiffre libelle="En attente de confirmation" valeur={c.enAttente} icone={c.enAttente > 0 ? "horloge" : undefined} />
          </dl>
        </div>
      </section>

      <section aria-labelledby="titre-declarer" className="grid gap-4">
        <div>
          <h2 id="titre-declarer" className="text-xl font-semibold">
            Déclarer un paiement
          </h2>
          <p className="mt-1 text-encre-2">Après avoir remis l&apos;argent au pressing ou envoyé un mobile money.</p>
        </div>
        <FormulairePaiement />
      </section>

      <section aria-labelledby="titre-historique" className="grid gap-3">
        <h2 id="titre-historique" className="text-xl font-semibold">
          Mes paiements · {c.paiements.length}
        </h2>
        {c.paiements.length === 0 ? (
          <p className="rounded-2xl bg-creux px-5 py-4 text-encre-2 ring-1 ring-trait">Aucun paiement déclaré pour le moment.</p>
        ) : (
          <ul className="grid gap-2">
            {c.paiements.map((p) => (
              <li key={p.id} className="grid gap-1 rounded-2xl bg-surface px-4 py-3 ring-1 ring-trait">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-lg">{formaterFCFA(p.montant)}</span>
                  <EtatPaiement statut={p.statut} />
                </div>
                <p className="text-[0.9375rem] text-encre-2">
                  {LIBELLE_MODE_PAIEMENT[p.mode]}
                  {p.reference ? ` · réf. ${p.reference}` : ""} · déclaré le{" "}
                  <time dateTime={p.declareLe.toISOString()}>{formaterHorodatage(p.declareLe)}</time>
                </p>
                {p.statut === "rejete" && p.motifRejet ? (
                  <p className="text-[0.9375rem]">
                    <span className="font-medium">Motif du refus :</span> {p.motifRejet}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="titre-commandes" className="grid gap-3">
        <h2 id="titre-commandes" className="text-xl font-semibold">
          Commandes à régler · {aRegler.length}
        </h2>
        <p className="-mt-1 text-[0.9375rem] text-encre-2">Chaque paiement confirmé règle d&apos;abord les commandes les plus anciennes.</p>
        {aRegler.length === 0 ? (
          <p className="rounded-2xl bg-creux px-5 py-4 text-encre-2 ring-1 ring-trait">Aucune commande à régler.</p>
        ) : (
          <ul className="grid gap-2">
            {aRegler.map((x) => (
              <li key={x.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-surface px-4 py-3 ring-1 ring-trait">
                <div>
                  <Link href={`/partenaire/commandes/${x.id}`} className="inline-flex min-h-11 items-center font-mono text-lg underline-offset-4 hover:underline">
                    {x.numero}
                  </Link>
                  <p className="text-[0.9375rem] text-encre-2">
                    {formaterFCFA(x.du - x.regle)} restant sur {formaterFCFA(x.du)}
                  </p>
                </div>
                <EtatReglement reglement={x.reglement} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function Chiffre({ libelle, valeur, icone }: { libelle: string; valeur: number; icone?: "horloge" }) {
  return (
    <div className="rounded-2xl bg-creux px-4 py-3 ring-1 ring-trait">
      <dt className="flex items-center gap-1.5 text-sm text-encre-2">
        {icone ? <Icone nom={icone} className="size-4" /> : null}
        {libelle}
      </dt>
      <dd className="mt-1 font-mono text-lg">{formaterFCFA(valeur)}</dd>
    </div>
  );
}
