import type { Metadata } from "next";
import { db } from "@/db";
import { exigerUtilisateur } from "@/lib/dal";
import { listerClients } from "@/lib/services/lectures-partenaire";
import { CarnetClients } from "./carnet-clients";

export const metadata: Metadata = { title: "Mes clients" };
export const instant = false; // session vérifiée à chaque navigation : voir ../layout.tsx

export default async function MesClients() {
  const u = await exigerUtilisateur(["partenaire"]);
  const clients = await listerClients(db, u);
  return <CarnetClients clients={clients} />;
}
