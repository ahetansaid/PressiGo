import type { Metadata } from "next";
import { db } from "@/db";
import { formaterTelephone } from "@/domain/telephone";
import { exigerUtilisateur } from "@/lib/dal";
import { lireReglages } from "@/lib/services/admin";
import { FormulaireReglages } from "./formulaire-reglages";

export const metadata: Metadata = { title: "Réglages du pressing" };
export const instant = false; // session vérifiée à chaque navigation : voir ../layout.tsx

export default function PageReglages() {
  return <Reglages />;
}

async function Reglages() {
  const u = await exigerUtilisateur(["admin"]);
  const r = await lireReglages(db, u.pressingId);
  return (
    <div className="mx-auto grid grid-cols-1 max-w-3xl gap-6">
      <div>
        <h1 className="font-display text-[clamp(2.25rem,6vw,3.5rem)] leading-none tracking-[-0.02em]">Réglages du pressing</h1>
        <p className="mt-3 max-w-[65ch] text-encre-2">Coordonnées et seuils qui déclenchent les alertes. Chaque modification est inscrite au journal.</p>
      </div>
      <div className="rounded-3xl bg-surface p-5 ring-1 ring-trait sm:p-7">
        <FormulaireReglages r={{ ...r, telephone: r.telephone ? formaterTelephone(r.telephone) : "", adresse: r.adresse ?? "" }} />
      </div>
    </div>
  );
}
