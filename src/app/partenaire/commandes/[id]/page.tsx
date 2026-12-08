import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { ListeIncidents } from "@/components/commande/incidents";
import { Suivi } from "@/components/commande/suivi";
import { Icone } from "@/components/icone";
import { EtatCommande } from "@/components/partenaire/etat-commande";
import { formaterJour, joursDeRetard, jourLocal } from "@/domain/dates";
import { formaterFCFA } from "@/domain/montants";
import { formaterTelephone } from "@/domain/telephone";
import { acteurDe, exigerUtilisateur } from "@/lib/dal";
import { incidentsDeCommande } from "@/lib/services/incidents";
import { lireCommande, type DetailCommande } from "@/lib/services/lectures-partenaire";
import { ActionsCommande } from "./actions-commande";

export const metadata: Metadata = { title: "Détail de la commande" };
export const instant = false; // session vérifiée à chaque navigation : voir ../../layout.tsx

export default function PageCommande({ params, searchParams }: PageProps<"/partenaire/commandes/[id]">) {
  return <Detail params={params} searchParams={searchParams} />;
}

async function Detail({
  params,
  searchParams,
}: {
  params: PageProps<"/partenaire/commandes/[id]">["params"];
  searchParams: PageProps<"/partenaire/commandes/[id]">["searchParams"];
}) {
  const u = await exigerUtilisateur(["partenaire"]);
  const [{ id }, { transmise }] = await Promise.all([params, searchParams]);
  // filtre pressing + propriétaire dans la requête : la commande d'un autre donne une page introuvable
  const c = await lireCommande(db, u, id);
  if (!c) notFound();
  const incidents = await incidentsDeCommande(db, acteurDe(u), c.id);

  const aujourdHui = jourLocal();
  const enCours = c.statut === "transmise" || c.statut === "en_traitement";
  const retard = enCours ? joursDeRetard(c.datePromise, aujourdHui) : 0;

  return (
    <div className="mx-auto grid max-w-3xl gap-5">
      <div className="flex flex-wrap items-center gap-3">
        <Link href="/partenaire" aria-label="Retour aux commandes" className="grid size-11 place-items-center rounded-full ring-1 ring-trait hover:bg-coque">
          <Icone nom="gauche" />
        </Link>
        <h1 className="flex-1 font-mono text-2xl">{c.numero}</h1>
        <EtatCommande statut={c.statut} retard={retard} />
      </div>

      {transmise ? (
        <p role="status" className="flex items-start gap-2 rounded-2xl bg-ok-fond px-4 py-3 text-ok">
          <Icone nom="check" className="mt-0.5 size-5" />
          <span>
            Commande {c.numero} transmise au pressing. Prochaine étape : déposez les articles, le blanchisseur les vérifiera avec vous.
          </span>
        </p>
      ) : null}

      <Carte titre="Client">
        <p className="font-medium">
          {c.client.nom}
          {c.client.quartier ? <span className="font-normal text-encre-2"> · {c.client.quartier}</span> : null}
        </p>
        <a href={`tel:${c.client.telephone}`} className="mt-1 inline-flex min-h-11 items-center gap-2 font-mono text-accent underline-offset-4 hover:underline">
          <Icone nom="telephone" className="size-4" />
          {formaterTelephone(c.client.telephone)}
        </a>
        <p className="text-sm text-encre-2">
          Promise le {formaterJour(c.datePromise)}
          {retard > 0 ? ` · en retard de ${retard} jour${retard > 1 ? "s" : ""}` : ""}
        </p>
      </Carte>

      <div className="rounded-3xl bg-surface p-5 ring-1 ring-trait">
        <ActionsCommande commandeId={c.id} statut={c.statut} pieces={c.pieces} montantClient={c.montantClient} />
      </div>

      {incidents.length > 0 ? (
        <Carte titre={`Incidents · ${incidents.length}`}>
          <ListeIncidents incidents={incidents} />
        </Carte>
      ) : null}

      <Carte titre="Suivi">
        <Suivi evenements={c.evenements} enCours={c.statut === "en_traitement" ? c.etape : null} />
      </Carte>

      <Carte titre={`Articles · ${c.pieces.length}`}>
        <ul className="grid gap-1">
          {c.lignes.map((l, i) => (
            <li key={i} className="flex justify-between gap-3">
              <span>
                {l.quantite} × {l.libelle}
              </span>
              <span className="font-mono">{formaterFCFA(l.quantite * l.prixClientUnitaire)}</span>
            </li>
          ))}
        </ul>
        {c.observations ? <p className="mt-2 text-sm text-encre-2">Remarques à la prise : {c.observations}</p> : null}
        <EcartsReception pieces={c.pieces} />
        <Montants c={c} />
      </Carte>
    </div>
  );
}

/** Ce que l'atelier a constaté au comptoir : à transmettre au client avant la remise. */
function EcartsReception({ pieces }: { pieces: DetailCommande["pieces"] }) {
  const ecarts = pieces.filter((p) => p.ecartReception);
  if (ecarts.length === 0) return null;
  return (
    <div className="mt-3 rounded-2xl bg-attente-fond px-4 py-3 text-attente">
      <p className="flex items-center gap-2 font-medium">
        <Icone nom="alerte" className="size-4 shrink-0" />
        {ecarts.length > 1 ? `${ecarts.length} écarts constatés` : "1 écart constaté"} à la réception par l&apos;atelier
      </p>
      <ul className="mt-1 grid gap-1 text-sm">
        {ecarts.map((p) => (
          <li key={p.id}>
            {p.libelle} <span className="font-mono">({p.etiquette})</span> : {p.ecartReception}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Carte({ titre, children }: { titre: string; children: React.ReactNode }) {
  return (
    <section className="rounded-3xl bg-surface p-5 ring-1 ring-trait">
      <h2 className="mb-2 text-sm font-medium tracking-[0.12em] text-encre-2 uppercase">{titre}</h2>
      {children}
    </section>
  );
}

function Montants({ c }: { c: DetailCommande }) {
  const cases: [string, number, boolean][] = [
    ["Client", c.montantClient, false],
    ["Pressing", c.montantPressing, false],
    ["Votre marge", c.montantClient - c.montantPressing, true],
  ];
  return (
    <dl className="mt-4 grid grid-cols-3 gap-2">
      {cases.map(([l, v, marge]) => (
        <div key={l} className={`rounded-2xl p-3 ${marge ? "bg-accent-doux" : "bg-creux ring-1 ring-trait"}`}>
          <dt className="text-sm text-encre-2">{l}</dt>
          <dd className={`font-mono text-lg ${marge ? "text-accent" : ""}`}>{formaterFCFA(v)}</dd>
        </div>
      ))}
    </dl>
  );
}

