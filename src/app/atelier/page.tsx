import type { Metadata } from "next";
import { BientotDisponible, Espace } from "@/components/espace/espace";

export const metadata: Metadata = { title: "Atelier" };
// vérification de session toujours fraîche : voir src/app/partenaire/layout.tsx
export const instant = false;

export default function EspaceAtelier() {
  return (
    <Espace role="blanchisseur" titre="Les commandes du pressing, étape par étape.">
      <BientotDisponible ecrans={["Tableau de l'atelier", "Réception des articles", "Commande en traitement", "Signaler un incident", "Remise au partenaire"]} />
    </Espace>
  );
}
