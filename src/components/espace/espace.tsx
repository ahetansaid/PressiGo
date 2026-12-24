import { Suspense } from "react";
import { BasculeTheme } from "../bascule-theme";
import { Logo } from "../logo";
import Link from "next/link";
import { Icone } from "../icone";
import { BandeauMotDePasse } from "./bandeau-mot-de-passe";
import { BoutonDeconnexion } from "./bouton-deconnexion";
import { Cloche } from "./notifications";
import { exigerUtilisateur } from "@/lib/dal";
import { LIBELLE_ROLE } from "@/domain/roles";
import type { Role } from "@/domain/commande/machine";

/**
 * Coquille commune des 4 espaces. La partie qui lit la session est sous <Suspense> :
 * le cadre s'affiche tout de suite, le contenu protégé n'est rendu qu'APRÈS la vérification
 * (compte actif, bon rôle) ; sans elle, rien du contenu n'est calculé ni envoyé.
 *
 * - `titre` : page d'accueil simple (« Bonjour … » + sous-titre) ;
 * - sans `titre`, chaque page affiche son propre titre ;
 * - `navigation` : menu de l'espace (barre basse sur téléphone).
 */
export function Espace({
  role,
  titre,
  navigation,
  children,
}: {
  role: Role;
  titre?: string;
  navigation?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <>
      {/* sous 640 px, marges et espacements resserrés : 5 cibles de 44 px tiennent à 320 px (zoom 200 %) */}
      <header className="sticky top-[calc(env(safe-area-inset-top,0px)+0.75rem)] z-30 px-2 sm:px-4">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-1 rounded-full bg-surface/80 py-1.5 pr-1.5 pl-2.5 shadow-fusion ring-1 ring-trait backdrop-blur-xl sm:gap-3 sm:pr-1.5 sm:pl-4">
          <Logo />
          <div className="flex items-center sm:gap-1">
            {/* lit la session : sous Suspense, rien n'est affiché tant qu'elle n'est pas vérifiée */}
            <Suspense fallback={null}>
              <Cloche />
            </Suspense>
            <BasculeTheme />
            <Link
              href="/compte/mot-de-passe"
              aria-label="Mon mot de passe"
              title="Mon mot de passe"
              className="grid size-11 place-items-center rounded-full text-encre-2 transition-colors duration-500 hover:bg-coque hover:text-encre"
            >
              <Icone nom="bouclier" className="size-5" />
            </Link>
            <BoutonDeconnexion />
          </div>
        </div>
      </header>
      {navigation}
      <main id="contenu" tabIndex={-1} className={`mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-8 ${navigation ? "pb-28 sm:pb-12" : ""}`}>
        <Suspense fallback={null}>
          <BandeauMotDePasse />
        </Suspense>
        <Suspense fallback={<p className="text-encre-2">Vérification de votre session…</p>}>
          <Protege role={role} titre={titre}>
            {children}
          </Protege>
        </Suspense>
      </main>
    </>
  );
}

async function Protege({ role, titre, children }: { role: Role; titre?: string; children: React.ReactNode }) {
  const u = await exigerUtilisateur([role]);
  if (!titre) return <>{children}</>;
  return (
    <>
      <p className="inline-flex items-center gap-2 rounded-full bg-coque px-3 py-1 text-xs font-medium tracking-[0.16em] text-encre-2 uppercase ring-1 ring-trait">
        <span className="size-1.5 rounded-full bg-accent" aria-hidden="true" />
        {LIBELLE_ROLE[u.role]}
      </p>
      <h1 className="mt-4 font-display text-[clamp(2.5rem,6vw,4rem)] leading-none tracking-[-0.02em]">
        Bonjour {u.nom.split(" ")[0]}
      </h1>
      <p className="mt-3 text-lg text-encre-2">{titre}</p>
      <div className="mt-10">{children}</div>
    </>
  );
}

/** Contenu provisoire des espaces, en attendant leurs écrans. */
export function BientotDisponible({ ecrans }: { ecrans: string[] }) {
  return (
    <div className="coque max-w-2xl">
      <div className="coeur p-7">
        <h2 className="text-lg font-semibold">Écrans en cours de construction</h2>
        <p className="mt-1 text-encre-2">Votre accès est vérifié. Ces écrans du prototype arrivent à la prochaine étape :</p>
        <ul className="mt-4 grid gap-2">
          {ecrans.map((e) => (
            <li key={e} className="flex items-center gap-3 rounded-2xl bg-creux px-4 py-3 ring-1 ring-trait">
              <span className="size-1.5 rounded-full bg-accent" aria-hidden="true" />
              {e}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
