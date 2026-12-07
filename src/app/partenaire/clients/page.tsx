import type { Metadata } from "next";
import { db } from "@/db";
import { exigerUtilisateur } from "@/lib/dal";
import { listerClients } from "@/lib/services/lectures-partenaire";
import { CarnetClients } from "./carnet-clients";

export const metadata: Metadata = { title: "Mes clients" };

export default async function MesClients() {
  const u = await exigerUtilisateur(["partenaire"]);
  const clients = await listerClients(db, u);
  return <CarnetClients clients={clients} />;
}
