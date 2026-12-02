import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/logo";

export const metadata: Metadata = { title: "Connexion" };

/** Provisoire : le vrai formulaire arrive avec l'authentification (étape 2 de l'ADR-001). */
export default function Connexion() {
  return (
    <main id="contenu" tabIndex={-1} className="grid flex-1 place-items-center px-4 py-24">
      <div className="coque w-full max-w-md">
        <div className="coeur p-8">
          <Logo />
          <h1 className="mt-8 font-display text-4xl leading-tight">Bientôt disponible</h1>
          <p className="mt-3 text-encre-2">
            L&apos;espace de connexion arrive à la prochaine étape du projet. Les comptes partenaire, atelier, gestionnaire et administrateur y seront
            ouverts.
          </p>
          <Link href="/" className="mt-8 inline-flex min-h-11 items-center rounded-full px-5 font-semibold ring-1 ring-trait hover:bg-coque">
            Retour à l&apos;accueil
          </Link>
        </div>
      </div>
    </main>
  );
}
