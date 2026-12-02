import type { Metadata } from "next";
import { BientotDisponible, Espace } from "@/components/espace/espace";

export const metadata: Metadata = { title: "Administration" };

export default function EspaceAdmin() {
  return (
    <Espace role="admin" titre="Comptes, catalogue et journal d'activité.">
      <BientotDisponible ecrans={["Utilisateurs et droits", "Catalogue et tarifs", "Journal d'activité", "Réglages du pressing"]} />
    </Espace>
  );
}
