import type { Metadata } from "next";
import { db } from "@/db";
import { ListeIncidents } from "@/components/commande/incidents";
import { Icone } from "@/components/icone";
import { LIBELLE_STATUT_INCIDENT, STATUTS_INCIDENT, type StatutIncident } from "@/domain/incident";
import { exigerUtilisateur } from "@/lib/dal";
import { incidentsAGerer } from "@/lib/services/incidents";
import { DecisionIncident } from "./decision-incident";

export const metadata: Metadata = { title: "Incidents" };
export const instant = false; // session vérifiée à chaque navigation : voir ../layout.tsx

export default function PageIncidents({ searchParams }: PageProps<"/gestion/incidents">) {
  return <Incidents searchParams={searchParams} />;
}

/** Bandeau après décision : seuls un statut connu et un numéro au bon format sont repris de l'adresse. */
function resultat(p: Record<string, string | string[] | undefined>): string | null {
  const numero = typeof p.numero === "string" && /^INC-\d{3,6}$/.test(p.numero) ? p.numero : null;
  const statut = STATUTS_INCIDENT.find((s) => s === p.traite) as StatutIncident | undefined;
  if (!numero || !statut || statut === "declare") return null;
  return `Incident ${numero} : ${LIBELLE_STATUT_INCIDENT[statut].toLowerCase()}. Le partenaire est prévenu.`;
}

async function Incidents({ searchParams }: { searchParams: PageProps<"/gestion/incidents">["searchParams"] }) {
  const u = await exigerUtilisateur(["gestionnaire"]);
  const [{ ouverts, clos }, params] = await Promise.all([incidentsAGerer(db, u.pressingId), searchParams]);
  const bandeau = resultat(params);

  return (
    <div className="mx-auto grid max-w-3xl gap-8">
      <div>
        <h1 className="font-display text-[clamp(2.25rem,6vw,3.5rem)] leading-none tracking-[-0.02em]">Incidents</h1>
        <p className="mt-3 max-w-[65ch] text-encre-2">
          Articles endommagés, tachés, perdus ou manquants, signalés par l&apos;atelier. Prenez-les en charge, puis clôturez-les : résolus, ou indemnisés
          avec le montant versé. Chaque décision est envoyée au partenaire.
        </p>
      </div>

      {bandeau ? (
        <p role="status" className="flex items-start gap-2 rounded-2xl bg-ok-fond px-4 py-3 text-ok">
          <Icone nom="check" className="mt-0.5 size-5" />
          <span>{bandeau}</span>
        </p>
      ) : null}

      <section aria-labelledby="titre-ouverts" className="grid gap-3">
        <h2 id="titre-ouverts" className="flex items-center gap-2 text-xl font-semibold">
          <Icone nom="horloge" /> À traiter · {ouverts.length}
          {ouverts.length > 0 ? <span className="text-base font-normal text-encre-2">(le plus ancien en premier)</span> : null}
        </h2>
        {ouverts.length === 0 ? (
          <p className="rounded-2xl bg-creux px-5 py-4 text-encre-2 ring-1 ring-trait">Aucun incident en cours.</p>
        ) : (
          <ListeIncidents
            incidents={ouverts}
            avecPartenaire
            actions={(i) => <DecisionIncident incidentId={i.id} numero={i.numero} statut={i.statut} />}
          />
        )}
      </section>

      <section aria-labelledby="titre-clos" className="grid gap-3">
        <h2 id="titre-clos" className="flex items-center gap-2 text-xl font-semibold">
          <Icone nom="journal" /> Derniers clos · {clos.length}
        </h2>
        {clos.length === 0 ? (
          <p className="rounded-2xl bg-creux px-5 py-4 text-encre-2 ring-1 ring-trait">Aucun incident clos pour le moment.</p>
        ) : (
          <ListeIncidents incidents={clos} avecPartenaire />
        )}
      </section>
    </div>
  );
}
