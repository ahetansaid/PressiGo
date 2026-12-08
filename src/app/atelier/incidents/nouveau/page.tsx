import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/db";
import { Icone } from "@/components/icone";
import { exigerUtilisateur } from "@/lib/dal";
import { commandesDeclarables } from "@/lib/services/lectures-atelier";
import { FormulaireIncident } from "./formulaire-incident";

export const metadata: Metadata = { title: "Signaler un incident" };
export const instant = false; // session vérifiée à chaque navigation : voir ../../layout.tsx

export default function PageNouvelIncident({ searchParams }: PageProps<"/atelier/incidents/nouveau">) {
  return <Nouveau searchParams={searchParams} />;
}

async function Nouveau({ searchParams }: { searchParams: PageProps<"/atelier/incidents/nouveau">["searchParams"] }) {
  const u = await exigerUtilisateur(["blanchisseur"]);
  const [{ commande }, commandes] = await Promise.all([searchParams, commandesDeclarables(db, u.pressingId)]);

  return (
    <div className="mx-auto grid max-w-5xl gap-5">
      <div className="flex flex-wrap items-center gap-3">
        <Link href="/atelier/incidents" aria-label="Retour aux incidents" className="grid size-11 place-items-center rounded-full ring-1 ring-trait hover:bg-coque">
          <Icone nom="gauche" />
        </Link>
        <h1 className="font-display text-[clamp(2rem,5vw,3rem)] leading-none tracking-[-0.02em]">Signaler un incident</h1>
      </div>
      <p className="max-w-[65ch] text-encre-2">
        Article endommagé, taché, perdu ou écart de quantité. L&apos;incident est rattaché à l&apos;étape où il est constaté : il situe la
        responsabilité sans contestation.
      </p>
      <FormulaireIncident commandes={commandes} commandeInitiale={typeof commande === "string" ? commande : null} declarant={u.nom} />
    </div>
  );
}
