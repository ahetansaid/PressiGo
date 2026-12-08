import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/db";
import { ListeIncidents } from "@/components/commande/incidents";
import { Icone } from "@/components/icone";
import { exigerUtilisateur } from "@/lib/dal";
import { incidentsDuPressing } from "@/lib/services/incidents";

export const metadata: Metadata = { title: "Incidents" };
export const instant = false; // session vérifiée à chaque navigation : voir ../layout.tsx

export default function PageIncidents({ searchParams }: PageProps<"/atelier/incidents">) {
  return <Incidents searchParams={searchParams} />;
}

async function Incidents({ searchParams }: { searchParams: PageProps<"/atelier/incidents">["searchParams"] }) {
  const u = await exigerUtilisateur(["blanchisseur"]);
  const [{ declare }, incidents] = await Promise.all([searchParams, incidentsDuPressing(db, u.pressingId)]);
  // n'afficher que la forme attendue : jamais de texte libre venu de l'URL
  const numero = typeof declare === "string" && /^INC-\d{3,}$/.test(declare) ? declare : null;

  return (
    <div className="mx-auto grid max-w-3xl gap-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="font-display text-[clamp(2.25rem,6vw,3.5rem)] leading-none tracking-[-0.02em]">Incidents</h1>
        <Link
          href="/atelier/incidents/nouveau"
          className="inline-flex min-h-[52px] items-center gap-4 rounded-full bg-accent py-1.5 pr-1.5 pl-6 font-semibold text-sur-accent"
        >
          Signaler un incident
          <span className="grid size-10 place-items-center rounded-full bg-sur-accent/15">
            <Icone nom="plus" />
          </span>
        </Link>
      </div>

      {numero ? (
        <p role="status" className="flex items-start gap-2 rounded-2xl bg-ok-fond px-4 py-3 text-ok">
          <Icone nom="check" className="mt-0.5 size-5" />
          <span>Incident {numero} enregistré. Le partenaire est prévenu.</span>
        </p>
      ) : null}

      {incidents.length === 0 ? (
        <p className="rounded-2xl bg-creux px-5 py-4 text-encre-2 ring-1 ring-trait">Aucun incident signalé pour le moment.</p>
      ) : (
        <ListeIncidents incidents={incidents} lienCommande="/atelier/commandes" />
      )}
    </div>
  );
}
