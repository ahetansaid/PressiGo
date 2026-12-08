import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { AnnoncesAtelier } from "@/components/atelier/annonces";
import { BoutonValider } from "@/components/atelier/bouton-valider";
import { ListeIncidents } from "@/components/commande/incidents";
import { ICONE_ETAPE, Suivi } from "@/components/commande/suivi";
import { Icone, type NomIcone } from "@/components/icone";
import { LIBELLE_ETAPE } from "@/components/partenaire/etat-commande";
import { ETAPES, type StatutCommande } from "@/domain/commande/machine";
import { formaterHorodatage, formaterJour, joursDeRetard, jourLocal } from "@/domain/dates";
import { acteurDe, exigerUtilisateur } from "@/lib/dal";
import { incidentsDeCommande } from "@/lib/services/incidents";
import { lireFicheAtelier, type FicheAtelier } from "@/lib/services/lectures-atelier";
import { ReceptionArticles } from "./reception";
import { ReporterTraitement } from "./report";

export const metadata: Metadata = { title: "Commande · atelier" };
export const instant = false; // session vérifiée à chaque navigation : voir ../../layout.tsx

export default function PageFiche({ params, searchParams }: PageProps<"/atelier/commandes/[id]">) {
  return <Fiche params={params} searchParams={searchParams} />;
}

async function Fiche({
  params,
  searchParams,
}: {
  params: PageProps<"/atelier/commandes/[id]">["params"];
  searchParams: PageProps<"/atelier/commandes/[id]">["searchParams"];
}) {
  const u = await exigerUtilisateur(["blanchisseur"]);
  const [{ id }, { recue }] = await Promise.all([params, searchParams]);
  // filtre pressing dans la requête : la commande d'un autre pressing donne une page introuvable
  const c = await lireFicheAtelier(db, u.pressingId, id);
  if (!c) notFound();
  const incidents = await incidentsDeCommande(db, acteurDe(u), c.id);
  const retard = c.statut === "transmise" || c.statut === "en_traitement" ? joursDeRetard(c.datePromise, jourLocal()) : 0;

  return (
    <AnnoncesAtelier>
      <div className="mx-auto grid max-w-5xl gap-5">
        <div className="flex flex-wrap items-center gap-3">
          <Link href="/atelier" aria-label="Retour au tableau" className="grid size-11 place-items-center rounded-full ring-1 ring-trait hover:bg-coque">
            <Icone nom="gauche" />
          </Link>
          <div className="flex-1">
            <h1 className="font-mono text-2xl">{c.numero}</h1>
            <p className="text-encre-2">
              {c.partenaire} · promise le {formaterJour(c.datePromise)}
              {retard > 0 ? ` · en retard de ${retard} jour${retard > 1 ? "s" : ""}` : ""}
            </p>
          </div>
          <EtatAtelier statut={c.statut} etape={c.etape} />
        </div>

        {recue ? (
          <p role="status" className="flex items-start gap-2 rounded-2xl bg-ok-fond px-4 py-3 text-ok">
            <Icone nom="check" className="mt-0.5 size-5" />
            <span>Réception enregistrée : les articles sont sous la responsabilité du pressing. Étape suivante : étiquetage.</span>
          </p>
        ) : null}

        {c.statut === "transmise" ? (
          <ReceptionArticles commandeId={c.id} partenaire={c.partenaire} observations={c.observations} pieces={c.pieces} />
        ) : (
          <div className="grid gap-5 lg:grid-cols-[1fr_20rem] lg:items-start">
            <div className="grid gap-5">
              {c.statut === "en_traitement" && c.etape ? (
                <div className="flex items-center gap-4 rounded-3xl bg-accent-doux p-5 text-accent">
                  <Icone nom={ICONE_ETAPE[c.etape]} className="size-10" />
                  <div>
                    <p className="text-sm">Étape {ETAPES.indexOf(c.etape) + 1} sur 5</p>
                    <p className="text-2xl font-semibold">{LIBELLE_ETAPE[c.etape]} en cours</p>
                  </div>
                </div>
              ) : null}
              <Articles c={c} />
              {incidents.length > 0 ? (
                <Carte titre={`Incidents · ${incidents.length}`}>
                  <ListeIncidents incidents={incidents} />
                </Carte>
              ) : null}
              <Carte titre="Historique">
                <Suivi evenements={c.evenements} enCours={c.statut === "en_traitement" ? c.etape : null} />
              </Carte>
            </div>

            <div className="grid gap-3 lg:sticky lg:top-28">
              {c.statut === "en_traitement" && c.etape ? (
                <>
                  <BoutonValider commandeId={c.id} numero={c.numero} etape={c.etape} plein />
                  {c.etape === "etiquetage" ? <ReporterTraitement commandeId={c.id} /> : null}
                </>
              ) : (
                <p className="rounded-2xl bg-creux px-4 py-3 text-[0.9375rem] ring-1 ring-trait">{phraseStatut(c)}</p>
              )}
              {c.statut === "en_traitement" || c.statut === "prete" ? (
                <Link
                  href={`/atelier/incidents/nouveau?commande=${c.id}`}
                  className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full font-semibold ring-1 ring-trait hover:bg-coque"
                >
                  <Icone nom="alerte" /> Signaler un problème
                </Link>
              ) : null}
            </div>
          </div>
        )}
      </div>
    </AnnoncesAtelier>
  );
}

function phraseStatut(c: FicheAtelier): string {
  const remise = c.evenements.findLast((e) => e.action === "recuperer");
  switch (c.statut) {
    case "prete":
      return "Commande prête. En attente du partenaire : il vérifie les articles au comptoir et confirme la récupération sur son téléphone.";
    case "remise_partenaire":
    case "cloturee":
      return remise ? `Remise au partenaire le ${formaterHorodatage(remise.creeLe)}. Les articles sont sous sa responsabilité.` : "Remise au partenaire.";
    case "annulee":
      return "Commande annulée par le partenaire avant le dépôt.";
    default:
      return "";
  }
}

function EtatAtelier({ statut, etape }: { statut: StatutCommande; etape: FicheAtelier["etape"] }) {
  const p: { libelle: string; icone: NomIcone; teinte: string } =
    statut === "transmise"
      ? { libelle: "À réceptionner", icone: "main", teinte: "bg-attente-fond text-attente" }
      : statut === "en_traitement" && etape
        ? { libelle: `${LIBELLE_ETAPE[etape]} en cours`, icone: ICONE_ETAPE[etape], teinte: "bg-accent-doux text-accent" }
        : statut === "prete"
          ? { libelle: "Prête · en attente du partenaire", icone: "horloge", teinte: "bg-ok-fond text-ok" }
          : statut === "annulee"
            ? { libelle: "Annulée", icone: "moins", teinte: "bg-creux text-encre-2 ring-1 ring-trait" }
            : { libelle: "Remise au partenaire", icone: "check", teinte: "bg-creux text-encre-2 ring-1 ring-trait" };
  return (
    <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-sm font-medium ${p.teinte}`}>
      <Icone nom={p.icone} className="size-4" />
      {p.libelle}
    </span>
  );
}

function Articles({ c }: { c: FicheAtelier }) {
  const verdict = new Map(c.reception.map((r) => [r.pieceId, r]));
  return (
    <Carte titre={`Articles et étiquettes · ${c.pieces.length}`}>
      <ul className="grid gap-2">
        {c.pieces.map((p) => {
          const r = verdict.get(p.id);
          return (
            <li key={p.id} className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1 border-b border-trait pb-2 last:border-0 last:pb-0">
              <span>
                {p.libelle}
                {r?.verdict === "ecart" ? <span className="block text-sm text-encre-2">Écart à la réception : {r.commentaire}</span> : null}
              </span>
              <span className="flex items-center gap-2">
                {r ? (
                  r.verdict === "ecart" ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-attente-fond px-2 py-0.5 text-sm font-medium text-attente">
                      <Icone nom="alerte" className="size-3.5" /> Écart
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-ok-fond px-2 py-0.5 text-sm font-medium text-ok">
                      <Icone nom="check" className="size-3.5" /> Conforme
                    </span>
                  )
                ) : null}
                <span className="font-mono text-sm text-encre-2">{p.etiquette}</span>
              </span>
            </li>
          );
        })}
      </ul>
      {c.observations ? <p className="mt-3 text-sm text-encre-2">Noté par le partenaire à la prise : {c.observations}</p> : null}
    </Carte>
  );
}

function Carte({ titre, children }: { titre: string; children: React.ReactNode }) {
  return (
    <section className="rounded-3xl bg-surface p-5 ring-1 ring-trait">
      <h2 className="mb-3 text-sm font-medium tracking-[0.12em] text-encre-2 uppercase">{titre}</h2>
      {children}
    </section>
  );
}
