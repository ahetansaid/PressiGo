import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/db";
import { Icone } from "@/components/icone";
import { BarreEtapes, EtatCommande } from "@/components/partenaire/etat-commande";
import { formaterJour, joursDeRetard, jourLocal } from "@/domain/dates";
import { exigerUtilisateur } from "@/lib/dal";
import { listerCommandes, STATUTS_PAR_VUE, type ResumeCommande, type VueCommande } from "@/lib/services/lectures-partenaire";

export const metadata: Metadata = { title: "Mes commandes" };
export const instant = false; // session vérifiée à chaque navigation : voir ./layout.tsx

const VUES: { cle: VueCommande; libelle: string }[] = [
  { cle: "en_cours", libelle: "En cours" },
  { cle: "pretes", libelle: "Prêtes" },
  { cle: "terminees", libelle: "Terminées" },
];

const VIDE: Record<VueCommande, string> = {
  en_cours: "Aucune commande en cours. Prenez une nouvelle commande chez un client.",
  pretes: "Aucune commande prête à récupérer pour le moment. Vous serez prévenu dès qu'une commande est rangée.",
  terminees: "Aucune commande terminée pour le moment.",
};

export default function MesCommandes({ searchParams }: PageProps<"/partenaire">) {
  return <Liste searchParams={searchParams} />;
}

async function Liste({ searchParams }: { searchParams: PageProps<"/partenaire">["searchParams"] }) {
  const u = await exigerUtilisateur(["partenaire"]);
  const { vue: brute } = await searchParams;
  const vue: VueCommande = VUES.some((v) => v.cle === brute) ? (brute as VueCommande) : "en_cours";

  const toutes = await listerCommandes(db, u);
  const aujourdHui = jourLocal();
  const compte = (v: VueCommande) => toutes.filter((c) => STATUTS_PAR_VUE[v].includes(c.statut)).length;
  const liste = toutes.filter((c) => STATUTS_PAR_VUE[vue].includes(c.statut));

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-[clamp(2.25rem,6vw,3.5rem)] leading-none tracking-[-0.02em]">Bonjour {u.nom.split(" ")[0]}</h1>
          <p className="mt-2 text-encre-2">
            {compte("en_cours")} en cours · {compte("pretes")} à récupérer ou remettre
          </p>
        </div>
        <Link
          href="/partenaire/nouvelle"
          className="group hidden min-h-[52px] items-center gap-4 rounded-full bg-accent py-1.5 pr-1.5 pl-6 font-semibold text-sur-accent sm:inline-flex"
        >
          Nouvelle commande
          <span className="grid size-10 place-items-center rounded-full bg-sur-accent/15">
            <Icone nom="plus" />
          </span>
        </Link>
      </div>

      <nav aria-label="Filtrer les commandes" className="mt-6">
        <ul className="inline-flex gap-1 rounded-full bg-coque p-1 ring-1 ring-trait">
          {VUES.map((v) => (
            <li key={v.cle}>
              <Link
                href={v.cle === "en_cours" ? "/partenaire" : `/partenaire?vue=${v.cle}`}
                aria-current={v.cle === vue ? "page" : undefined}
                className={`inline-flex min-h-11 items-center rounded-full px-4 text-[0.9375rem] font-medium transition-colors ${
                  v.cle === vue ? "bg-surface text-encre shadow-sm ring-1 ring-trait" : "text-encre-2 hover:text-encre"
                }`}
              >
                {v.libelle} · {compte(v.cle)}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <h2 className="sr-only">{VUES.find((v) => v.cle === vue)!.libelle}</h2>
      {liste.length === 0 ? (
        <p className="mt-6 max-w-[60ch] rounded-2xl bg-creux px-5 py-4 text-encre-2 ring-1 ring-trait">{VIDE[vue]}</p>
      ) : (
        <ul className="mt-6 grid gap-3 lg:grid-cols-2">
          {liste.map((c) => (
            <li key={c.id}>
              <CarteCommande c={c} aujourdHui={aujourdHui} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function CarteCommande({ c, aujourdHui }: { c: ResumeCommande; aujourdHui: string }) {
  const retard = c.statut === "en_traitement" || c.statut === "transmise" ? joursDeRetard(c.datePromise, aujourdHui) : 0;
  return (
    <Link
      href={`/partenaire/commandes/${c.id}`}
      className="block rounded-3xl bg-surface p-5 ring-1 ring-trait transition-shadow duration-300 hover:shadow-fusion"
    >
      <div className="flex items-start justify-between gap-3">
        <span className="font-mono text-lg">{c.numero}</span>
        <EtatCommande statut={c.statut} retard={retard} />
      </div>
      <p className="mt-1 font-medium">
        {c.client}
        {c.quartier ? <span className="font-normal text-encre-2"> · {c.quartier}</span> : null}
      </p>
      <p className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-[0.9375rem] text-encre-2">
        <span className="inline-flex items-center gap-1.5">
          <Icone nom="sac" className="size-4" /> {c.articles} article{c.articles > 1 ? "s" : ""}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Icone nom="calendrier" className="size-4" /> Promise le {formaterJour(c.datePromise)}
        </span>
      </p>
      {c.statut === "en_traitement" && c.etape ? <BarreEtapes etape={c.etape} /> : null}
    </Link>
  );
}
