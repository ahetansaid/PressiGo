import type { Metadata } from "next";
import { db } from "@/db";
import { ajouterJours, jourLocal } from "@/domain/dates";
import { exigerUtilisateur } from "@/lib/dal";
import { catalogueActif, delaiStandardHeures, listerClients } from "@/lib/services/lectures-partenaire";
import { AssistantCommande } from "./assistant-commande";

export const metadata: Metadata = { title: "Nouvelle commande" };
export const instant = false; // session vérifiée à chaque navigation : voir ../layout.tsx

export default async function NouvelleCommande() {
  const u = await exigerUtilisateur(["partenaire"]);
  const [clients, catalogue, delai] = await Promise.all([
    listerClients(db, u),
    catalogueActif(db, u.pressingId),
    delaiStandardHeures(db, u.pressingId),
  ]);
  const aujourdHui = jourLocal();

  return (
    <AssistantCommande
      clients={clients.map(({ id, nom, telephone, quartier }) => ({ id, nom, telephone, quartier }))}
      catalogue={catalogue}
      aujourdHui={aujourdHui}
      dateConseillee={ajouterJours(aujourdHui, Math.max(0, Math.ceil(delai / 24)))}
    />
  );
}
