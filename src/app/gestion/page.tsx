import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/db";
import { BientotDisponible } from "@/components/espace/espace";
import { Icone } from "@/components/icone";
import { formaterFCFA } from "@/domain/montants";
import { exigerUtilisateur } from "@/lib/dal";
import { comptesPartenaires, paiementsDuPressing } from "@/lib/services/paiements";

export const metadata: Metadata = { title: "Gestion" };
export const instant = false; // session vérifiée à chaque navigation : voir ./layout.tsx

export default function AccueilGestion() {
  return <Accueil />;
}

async function Accueil() {
  const u = await exigerUtilisateur(["gestionnaire"]);
  const [{ aTraiter }, { comptes }] = await Promise.all([paiementsDuPressing(db, u.pressingId), comptesPartenaires(db, u.pressingId)]);
  const auDessus = comptes.filter((c) => c.situation === "au_dessus");

  return (
    <>
      <h1 className="font-display text-[clamp(2.25rem,6vw,3.5rem)] leading-none tracking-[-0.02em]">Bonjour {u.nom.split(" ")[0]}</h1>
      <p className="mt-2 text-encre-2">Paiements, soldes et situation financière du pressing.</p>

      <div className="mt-8 grid gap-3 sm:grid-cols-2">
        <Tuile
          href="/gestion/paiements"
          icone="portefeuille"
          titre={`${aTraiter.length} paiement${aTraiter.length > 1 ? "s" : ""} à confirmer`}
          detail={aTraiter.length > 0 ? `${formaterFCFA(aTraiter.reduce((s, p) => s + p.montant, 0))} déclarés par les partenaires` : "Rien en attente"}
          attention={aTraiter.length > 0}
        />
        <Tuile
          href="/gestion/partenaires"
          icone="groupe"
          titre={`${auDessus.length} partenaire${auDessus.length > 1 ? "s" : ""} au-dessus du seuil`}
          detail={auDessus.length > 0 ? auDessus.map((c) => c.nom).slice(0, 3).join(", ") + (auDessus.length > 3 ? "…" : "") : "Tous les soldes sont sous le seuil"}
          attention={auDessus.length > 0}
        />
      </div>

      <div className="mt-10">
        <BientotDisponible ecrans={["Tableau de bord et alertes", "Dépenses et achats", "Mouvements et situation"]} />
      </div>
    </>
  );
}

function Tuile({ href, icone, titre, detail, attention }: { href: string; icone: "portefeuille" | "groupe"; titre: string; detail: string; attention: boolean }) {
  return (
    <Link href={href} className="flex items-start gap-4 rounded-3xl bg-surface p-5 ring-1 ring-trait transition-shadow duration-300 hover:shadow-fusion">
      <span className={`grid size-12 shrink-0 place-items-center rounded-full ${attention ? "bg-attente-fond text-attente" : "bg-ok-fond text-ok"}`}>
        <Icone nom={attention ? "alerte" : icone} />
      </span>
      <span className="grid gap-0.5">
        <span className="text-lg font-semibold">{titre}</span>
        <span className="text-encre-2">{detail}</span>
      </span>
    </Link>
  );
}
