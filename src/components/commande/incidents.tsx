import Link from "next/link";
import type { ReactNode } from "react";
import { Icone } from "../icone";
import { LIBELLE_ETAPE } from "../partenaire/etat-commande";
import { formaterHorodatage } from "@/domain/dates";
import { formaterFCFA } from "@/domain/montants";
import { LIBELLE_STATUT_INCIDENT, LIBELLE_TYPE_INCIDENT, type StatutIncident } from "@/domain/incident";
import type { ResumeIncident } from "@/lib/services/incidents";

const TEINTE_STATUT: Record<StatutIncident, string> = {
  declare: "bg-alerte-fond text-alerte",
  en_traitement: "bg-attente-fond text-attente",
  resolu: "bg-ok-fond text-ok",
  indemnise: "bg-ok-fond text-ok",
};

/**
 * Liste d'incidents ; `lienCommande` : préfixe vers la fiche de la commande (atelier) ;
 * `avecPartenaire` : affiche le partenaire (gestion) ; `actions` : zone d'action par incident.
 */
export function ListeIncidents({
  incidents,
  lienCommande,
  avecPartenaire = false,
  actions,
}: {
  incidents: ResumeIncident[];
  lienCommande?: string;
  avecPartenaire?: boolean;
  actions?: (i: ResumeIncident) => ReactNode;
}) {
  return (
    <ul className="grid gap-3">
      {incidents.map((i) => (
        <li key={i.id} className="rounded-2xl bg-creux p-4 ring-1 ring-trait">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono font-medium">{i.numero}</span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-surface px-2.5 py-1 text-sm font-medium ring-1 ring-trait">
              <Icone nom="alerte" className="size-4" />
              {LIBELLE_TYPE_INCIDENT[i.type]}
            </span>
            <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-sm font-medium ${TEINTE_STATUT[i.statut]}`}>
              <Icone nom={i.statut === "resolu" || i.statut === "indemnise" ? "check" : "horloge"} className="size-4" />
              {LIBELLE_STATUT_INCIDENT[i.statut]}
            </span>
          </div>
          <p className="mt-2">{i.description}</p>
          <p className="mt-1 text-sm text-encre-2">
            {lienCommande ? (
              <Link href={`${lienCommande}/${i.commandeId}`} className="font-mono text-accent underline-offset-4 hover:underline">
                {i.commande}
              </Link>
            ) : (
              <span className="font-mono">{i.commande}</span>
            )}
            {" · "}
            {i.article ? `${i.article} (${i.etiquette})` : "toute la commande"}
            {avecPartenaire ? ` · ${i.partenaire}` : ""}
            {" · constaté "}
            {i.etapeConstat ? `au ${LIBELLE_ETAPE[i.etapeConstat].toLowerCase()}` : "après le rangement"}
          </p>
          <p className="text-sm text-encre-2">
            Signalé par {i.declarePar} · <time dateTime={i.creeLe.toISOString()}>{formaterHorodatage(i.creeLe)}</time>
          </p>
          {i.noteTraitement || i.montantIndemnisation !== null ? (
            <div className="mt-3 rounded-xl bg-surface px-3 py-2 ring-1 ring-trait">
              <p className="text-sm font-medium">
                Réponse du pressing
                {i.resoluLe ? (
                  <>
                    {" · "}
                    <time dateTime={i.resoluLe.toISOString()} className="font-normal text-encre-2">
                      {formaterHorodatage(i.resoluLe)}
                    </time>
                  </>
                ) : null}
              </p>
              {i.montantIndemnisation !== null ? <p className="font-mono">Indemnisation : {formaterFCFA(i.montantIndemnisation)}</p> : null}
              {i.noteTraitement ? <p>{i.noteTraitement}</p> : null}
            </div>
          ) : null}
          {i.photo ? (
            <a
              href={`/api/photos/incidents/${i.id}`}
              target="_blank"
              rel="noopener"
              className="mt-2 inline-flex min-h-11 items-center gap-2 font-medium text-accent underline-offset-4 hover:underline"
            >
              <Icone nom="oeil" className="size-4" />
              Voir la photo <span className="sr-only">de l&apos;incident {i.numero} (nouvel onglet)</span>
            </a>
          ) : null}
          {actions ? <div className="mt-3">{actions(i)}</div> : null}
        </li>
      ))}
    </ul>
  );
}
