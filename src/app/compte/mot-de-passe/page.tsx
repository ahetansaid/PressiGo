import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Icone } from "@/components/icone";
import { Logo } from "@/components/logo";
import { ESPACE_PAR_ROLE } from "@/domain/roles";
import { exigerSessionPourMotDePasse } from "@/lib/dal";
import { FormulaireMotDePasse } from "./formulaire";

export const metadata: Metadata = { title: "Mon mot de passe" };
export const instant = false; // session vérifiée à chaque affichage

export default function PageMotDePasse() {
  return (
    <main id="contenu" tabIndex={-1} className="grid flex-1 place-items-center px-4 py-16">
      <div className="w-full max-w-md">
        <Logo />
        <div className="coque mt-8">
          <div className="coeur p-7 sm:p-9">
            <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-creux" aria-hidden="true" />}>
              <Contenu />
            </Suspense>
          </div>
        </div>
      </div>
    </main>
  );
}

async function Contenu() {
  const { utilisateur, provisoire } = await exigerSessionPourMotDePasse();
  return (
    <>
      <h1 className="font-display text-[2.5rem] leading-none tracking-[-0.02em]">{provisoire ? "Choisissez votre mot de passe" : "Changer mon mot de passe"}</h1>
      {provisoire ? (
        <p className="mt-4 flex items-start gap-2 rounded-2xl bg-attente-fond px-4 py-3 text-attente">
          <Icone nom="bouclier" className="mt-0.5 size-5 shrink-0" />
          <span>
            Bonjour {utilisateur.nom.split(" ")[0]}. Le mot de passe donné par l&apos;administrateur est provisoire : remplacez-le par un mot de passe que vous
            seul connaissez avant de continuer.
          </span>
        </p>
      ) : (
        <p className="mt-3 text-encre-2">Vos autres appareils seront déconnectés.</p>
      )}
      <FormulaireMotDePasse />
      {provisoire ? null : (
        <Link href={ESPACE_PAR_ROLE[utilisateur.role]} className="mt-6 inline-flex min-h-11 items-center gap-1.5 font-medium text-accent underline-offset-4 hover:underline">
          <Icone nom="gauche" className="size-4" /> Revenir à mon espace
        </Link>
      )}
    </>
  );
}
