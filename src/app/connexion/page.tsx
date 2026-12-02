import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { FormulaireConnexion } from "@/components/connexion/formulaire-connexion";
import { Logo } from "@/components/logo";

export const metadata: Metadata = { title: "Connexion" };

export default function Connexion() {
  return (
    <main id="contenu" tabIndex={-1} className="grid flex-1 place-items-center px-4 py-16">
      <div className="w-full max-w-md">
        <Link href="/" aria-label="PressiGo, retour à l'accueil" className="inline-block">
          <Logo />
        </Link>
        <div className="coque mt-8">
          <div className="coeur p-7 sm:p-9">
            <h1 className="font-display text-[2.75rem] leading-none tracking-[-0.02em]">Bon retour</h1>
            <p className="mt-3 text-encre-2">Connectez-vous avec le numéro de téléphone enregistré par votre pressing.</p>
            {/* le formulaire lit l'adresse (?suite=, ?refus=) : il est rendu à la demande */}
            <Suspense fallback={<div className="mt-8 h-72 animate-pulse rounded-2xl bg-creux" aria-hidden="true" />}>
              <FormulaireConnexion />
            </Suspense>
          </div>
        </div>
      </div>
    </main>
  );
}
