import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { Icone } from "@/components/icone";
import { exigerUtilisateur } from "@/lib/dal";
import { listerCatalogue } from "@/lib/services/admin";
import { FormulaireArticle } from "../formulaire-article";
import { ActivationArticle } from "./activation-article";

export const metadata: Metadata = { title: "Modifier un article" };
export const instant = false; // session vérifiée à chaque navigation : voir ../../layout.tsx

export default function PageArticle({ params }: PageProps<"/admin/catalogue/[id]">) {
  return <FicheArticle params={params} />;
}

async function FicheArticle({ params }: { params: PageProps<"/admin/catalogue/[id]">["params"] }) {
  const u = await exigerUtilisateur(["admin"]);
  const { id } = await params;
  const a = (await listerCatalogue(db, u.pressingId)).find((x) => x.id === id);
  if (!a) notFound();

  return (
    <div className="mx-auto grid grid-cols-1 max-w-3xl gap-6">
      <Link href="/admin/catalogue" className="inline-flex min-h-11 w-fit items-center gap-1.5 font-medium text-accent underline-offset-4 hover:underline">
        <Icone nom="gauche" className="size-4" /> Tout le catalogue
      </Link>
      <div>
        <h1 className="font-display text-[clamp(2rem,5vw,3rem)] leading-none tracking-[-0.02em]">{a.nom}</h1>
        <p className="mt-3 text-encre-2">
          <span className="font-mono">{a.code}</span> · {a.actif ? "proposé aux partenaires" : "retiré du catalogue"} ·{" "}
          {a.utilisations === 0 ? "jamais commandé" : `${a.utilisations} ligne${a.utilisations > 1 ? "s" : ""} de commande`}
        </p>
      </div>
      <section aria-labelledby="titre-prix" className="grid gap-4 rounded-3xl bg-surface p-5 ring-1 ring-trait">
        <h2 id="titre-prix" className="text-xl font-semibold">
          Nom et prix
        </h2>
        <FormulaireArticle article={{ id: a.id, code: a.code, nom: a.nom, prixClient: a.prixClient, prixPressing: a.prixPressing }} />
      </section>
      <section aria-labelledby="titre-dispo" className="grid gap-3 rounded-3xl bg-surface p-5 ring-1 ring-trait">
        <h2 id="titre-dispo" className="text-xl font-semibold">
          Disponibilité
        </h2>
        <p className="text-encre-2">Un article retiré n&apos;est plus proposé pour les nouvelles commandes ; les commandes passées le gardent.</p>
        <ActivationArticle id={a.id} nom={a.nom} actif={a.actif} />
      </section>
    </div>
  );
}
