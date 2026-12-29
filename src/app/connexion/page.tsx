import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { FormulaireConnexion } from "@/components/connexion/formulaire-connexion";
import { Bulles } from "@/components/illustrations";
import { Logo } from "@/components/logo";
import photo from "../../../public/images/connexion-serviettes-pastel.jpg";

export const metadata: Metadata = { title: "Connexion" };

export default function Connexion() {
  return (
    <main id="contenu" tabIndex={-1} className="grid flex-1 place-items-center px-4 py-12 sm:py-16">
      <div className="grid w-full max-w-5xl items-center gap-10 lg:grid-cols-[1fr_1.05fr] lg:gap-16">
        <div className="w-full max-w-md justify-self-center lg:justify-self-end">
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

        {/* panneau illustré : grand écran seulement, décoratif */}
        <div aria-hidden="true" className="relative hidden aspect-[4/5] w-full max-w-md lg:block">
          <div className="coque absolute inset-0">
            <div className="coeur relative size-full overflow-hidden">
              <Image src={photo} alt="" placeholder="blur" sizes="28rem" className="object-cover" fill />
            </div>
          </div>
          <Bulles className="absolute -top-6 -right-6 w-24" />
          <p className="absolute bottom-6 left-6 rounded-2xl bg-surface/90 px-5 py-4 font-display text-3xl leading-tight text-encre shadow-douce backdrop-blur-md">
            Chaque article, <em className="text-accent">suivi.</em>
          </p>
        </div>
      </div>
    </main>
  );
}
