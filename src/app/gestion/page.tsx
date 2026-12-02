import type { Metadata } from "next";
import { BientotDisponible, Espace } from "@/components/espace/espace";

export const metadata: Metadata = { title: "Gestion" };

export default function EspaceGestion() {
  return (
    <Espace role="gestionnaire" titre="Paiements, soldes et situation financière du pressing.">
      <BientotDisponible ecrans={["Tableau de bord", "Paiements à confirmer", "Comptes partenaires", "Dépenses et achats", "Mouvements et situation"]} />
    </Espace>
  );
}
