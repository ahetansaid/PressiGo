import type { Metadata } from "next";
import { BientotDisponible, Espace } from "@/components/espace/espace";

export const metadata: Metadata = { title: "Espace partenaire" };

export default function EspacePartenaire() {
  return (
    <Espace role="partenaire" titre="Vos commandes, vos clients et votre solde.">
      <BientotDisponible ecrans={["Mes commandes", "Nouvelle commande", "Détail d'une commande", "Récupération et remise", "Mes clients", "Mon solde"]} />
    </Espace>
  );
}
