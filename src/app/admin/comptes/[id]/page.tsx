import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { Icone } from "@/components/icone";
import { DESCRIPTION_ROLE } from "@/domain/admin";
import { formaterHorodatage } from "@/domain/dates";
import { LIBELLE_ROLE } from "@/domain/roles";
import { formaterTelephone } from "@/domain/telephone";
import { exigerUtilisateur } from "@/lib/dal";
import { listerComptes } from "@/lib/services/admin";
import { Activation, FormulaireModification, Reinitialisation } from "./actions-compte";

export const metadata: Metadata = { title: "Gérer un compte" };
export const instant = false; // session vérifiée à chaque navigation : voir ../../layout.tsx

export default function PageCompte({ params }: PageProps<"/admin/comptes/[id]">) {
  return <FicheCompte params={params} />;
}

async function FicheCompte({ params }: { params: PageProps<"/admin/comptes/[id]">["params"] }) {
  const u = await exigerUtilisateur(["admin"]);
  const { id } = await params;
  // filtré par pressing : un compte d'un autre pressing n'existe pas ici
  const c = (await listerComptes(db, u.pressingId)).find((x) => x.id === id);
  if (!c) notFound();
  const moi = c.id === u.id;

  return (
    <div className="mx-auto grid grid-cols-1 max-w-3xl gap-6">
      <Link href="/admin/comptes" className="inline-flex min-h-11 w-fit items-center gap-1.5 font-medium text-accent underline-offset-4 hover:underline">
        <Icone nom="gauche" className="size-4" /> Tous les comptes
      </Link>
      <div>
        <h1 className="font-display text-[clamp(2rem,5vw,3rem)] leading-none tracking-[-0.02em]">{c.nom}</h1>
        <p className="mt-3 text-encre-2">
          {LIBELLE_ROLE[c.role]} · <span className="font-mono">{formaterTelephone(c.telephone)}</span> · {c.actif ? "compte actif" : "compte suspendu"}
          {c.derniereConnexion ? (
            <>
              {" · dernière connexion le "}
              <time dateTime={c.derniereConnexion.toISOString()}>{formaterHorodatage(c.derniereConnexion)}</time>
            </>
          ) : (
            " · jamais connecté"
          )}
        </p>
        <p className="mt-1 text-sm text-encre-2">{DESCRIPTION_ROLE[c.role]}</p>
      </div>

      <section aria-labelledby="titre-infos" className="grid gap-4 rounded-3xl bg-surface p-5 ring-1 ring-trait">
        <h2 id="titre-infos" className="text-xl font-semibold">
          Informations
        </h2>
        <FormulaireModification c={{ id: c.id, nom: c.nom, telephone: formaterTelephone(c.telephone), zone: c.zone, partenaire: c.role === "partenaire" }} />
      </section>

      <section aria-labelledby="titre-mdp" className="grid gap-3 rounded-3xl bg-surface p-5 ring-1 ring-trait">
        <h2 id="titre-mdp" className="text-xl font-semibold">
          Mot de passe
        </h2>
        {moi ? (
          <p>
            Pour votre propre compte,{" "}
            <Link href="/compte/mot-de-passe" className="font-medium text-accent underline underline-offset-4">
              changez votre mot de passe ici
            </Link>
            .
          </p>
        ) : (
          <>
            <p className="text-encre-2">
              Mot de passe oublié ? Générez-en un provisoire : l&apos;ancien cesse de fonctionner, ses sessions sont fermées, et un nouveau lui sera demandé à la
              connexion.
              {c.motDePasseAChanger ? " Le mot de passe actuel est encore provisoire." : ""}
            </p>
            <Reinitialisation id={c.id} nom={c.nom} />
          </>
        )}
      </section>

      <section aria-labelledby="titre-acces" className="grid gap-3 rounded-3xl bg-surface p-5 ring-1 ring-trait">
        <h2 id="titre-acces" className="text-xl font-semibold">
          Accès
        </h2>
        {moi ? <p className="text-encre-2">Vous ne pouvez pas suspendre votre propre compte.</p> : <Activation id={c.id} nom={c.nom} actif={c.actif} />}
      </section>
    </div>
  );
}
