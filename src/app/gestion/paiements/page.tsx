import type { Metadata } from "next";
import { db } from "@/db";
import { Icone } from "@/components/icone";
import { EtatPaiement } from "@/components/paiement/etats";
import { formaterHorodatage } from "@/domain/dates";
import { formaterFCFA } from "@/domain/montants";
import { LIBELLE_MODE_PAIEMENT } from "@/domain/paiement";
import { exigerUtilisateur } from "@/lib/dal";
import { paiementsDuPressing, type PaiementATraiter } from "@/lib/services/paiements";
import { DecisionPaiement } from "./decision-paiement";

export const metadata: Metadata = { title: "Paiements des partenaires" };
export const instant = false; // session vérifiée à chaque navigation : voir ../layout.tsx

export default function PagePaiements({ searchParams }: PageProps<"/gestion/paiements">) {
  return <Paiements searchParams={searchParams} />;
}

/** Bandeau après traitement : seuls un statut connu et des nombres sont repris de l'adresse. */
function resultat(p: Record<string, string | string[] | undefined>): string | null {
  const nombre = (v: unknown) => (typeof v === "string" && /^\d{1,9}$/.test(v) ? Number(v) : null);
  const montant = nombre(p.montant);
  if (montant === null) return null;
  if (p.traite === "rejete") return `Paiement de ${formaterFCFA(montant)} refusé. Le partenaire est prévenu avec votre motif.`;
  if (p.traite === "confirme") {
    const avance = nombre(p.avance) ?? 0;
    return `Paiement de ${formaterFCFA(montant)} confirmé${avance > 0 ? `, dont ${formaterFCFA(avance)} gardés en avance` : ""}. Le partenaire est prévenu.`;
  }
  return null;
}

async function Paiements({ searchParams }: { searchParams: PageProps<"/gestion/paiements">["searchParams"] }) {
  const u = await exigerUtilisateur(["gestionnaire"]);
  const [{ aTraiter, traites }, params] = await Promise.all([paiementsDuPressing(db, u.pressingId), searchParams]);
  const bandeau = resultat(params);
  const total = aTraiter.reduce((s, p) => s + p.montant, 0);

  return (
    <div className="mx-auto grid max-w-3xl gap-8">
      <div>
        <h1 className="font-display text-[clamp(2.25rem,6vw,3.5rem)] leading-none tracking-[-0.02em]">Paiements des partenaires</h1>
        <p className="mt-3 max-w-[65ch] text-encre-2">
          Les partenaires déclarent ce qu&apos;ils ont versé. Confirmez seulement après avoir constaté l&apos;argent (caisse ou relevé mobile money) :
          la confirmation réduit leur solde et règle leurs commandes les plus anciennes.
        </p>
      </div>

      {bandeau ? (
        <p role="status" className="flex items-start gap-2 rounded-2xl bg-ok-fond px-4 py-3 text-ok">
          <Icone nom="check" className="mt-0.5 size-5" />
          <span>{bandeau}</span>
        </p>
      ) : null}

      <section aria-labelledby="titre-a-traiter" className="grid gap-3">
        <h2 id="titre-a-traiter" className="flex flex-wrap items-center gap-2 text-xl font-semibold">
          <Icone nom="horloge" /> À confirmer · {aTraiter.length}
          {aTraiter.length > 0 ? <span className="text-base font-normal text-encre-2">({formaterFCFA(total)} au total)</span> : null}
        </h2>
        {aTraiter.length === 0 ? (
          <p className="rounded-2xl bg-creux px-5 py-4 text-encre-2 ring-1 ring-trait">Aucun paiement en attente de confirmation.</p>
        ) : (
          <ul className="grid gap-3">
            {aTraiter.map((p) => (
              <li key={p.id} className="grid gap-4 rounded-3xl bg-surface p-5 ring-1 ring-trait">
                <Resume p={p} />
                <DecisionPaiement paiementId={p.id} libelle={`${formaterFCFA(p.montant)} de ${p.partenaire}`} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="titre-traites" className="grid gap-3">
        <h2 id="titre-traites" className="flex items-center gap-2 text-xl font-semibold">
          <Icone nom="journal" /> Derniers traités · {traites.length}
        </h2>
        {traites.length === 0 ? (
          <p className="rounded-2xl bg-creux px-5 py-4 text-encre-2 ring-1 ring-trait">Aucun paiement traité pour le moment.</p>
        ) : (
          <ul className="grid gap-2">
            {traites.map((p) => (
              <li key={p.id} className="grid gap-1 rounded-2xl bg-surface px-4 py-3 ring-1 ring-trait">
                <Resume p={p} />
                <p className="text-sm text-encre-2">
                  {p.statut === "confirme" ? "Confirmé" : "Refusé"} par {p.traitePar ?? "—"}
                  {p.traiteLe ? (
                    <>
                      {" le "}
                      <time dateTime={p.traiteLe.toISOString()}>{formaterHorodatage(p.traiteLe)}</time>
                    </>
                  ) : null}
                  {p.statut === "rejete" && p.motifRejet ? ` · motif : ${p.motifRejet}` : ""}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function Resume({ p }: { p: PaiementATraiter }) {
  return (
    <div className="grid gap-1">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-mono text-xl">{formaterFCFA(p.montant)}</span>
        <EtatPaiement statut={p.statut} />
      </div>
      <p className="font-medium">{p.partenaire}</p>
      <p className="text-[0.9375rem] text-encre-2">
        {LIBELLE_MODE_PAIEMENT[p.mode]}
        {p.reference ? (
          <>
            {" · réf. "}
            <span className="font-mono">{p.reference}</span>
          </>
        ) : null}
        {" · déclaré le "}
        <time dateTime={p.declareLe.toISOString()}>{formaterHorodatage(p.declareLe)}</time>
      </p>
    </div>
  );
}
