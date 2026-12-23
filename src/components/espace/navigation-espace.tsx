"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icone, type NomIcone } from "../icone";

export type LienEspace = {
  href: string;
  libelle: string;
  icone: NomIcone;
  /** le lien est actif sur ces chemins (préfixes) ; à défaut, sur `href` exactement et ses sous-pages */
  aussiActifSur?: string[];
  /** actif seulement sur `href` lui-même (page d'accueil d'un espace) */
  exact?: boolean;
};

function estActif(l: LienEspace, chemin: string): boolean {
  if (chemin === l.href) return true;
  if (l.aussiActifSur?.some((p) => chemin.startsWith(p))) return true;
  return !l.exact && chemin.startsWith(`${l.href}/`);
}

const COLONNES: Record<number, string> = { 2: "grid-cols-2", 3: "grid-cols-3", 4: "grid-cols-4", 5: "grid-cols-5" };
/** Sur téléphone, cinq onglets tiennent dans 360 px seulement avec un libellé plus petit. */
const TAILLE_LIBELLE: Record<number, string> = { 5: "text-xs tracking-tight" };

/** Menu d'un espace : barre basse sur téléphone (pouce), rangée d'onglets à partir de la tablette. */
export function NavigationEspace({ libelle, liens }: { libelle: string; liens: LienEspace[] }) {
  const chemin = usePathname();
  return (
    <nav
      aria-label={libelle}
      className="fixed inset-x-0 bottom-0 z-30 border-t border-trait bg-surface/95 pb-[env(safe-area-inset-bottom,0px)] backdrop-blur-xl sm:static sm:mx-auto sm:mt-6 sm:w-full sm:max-w-6xl sm:border-0 sm:bg-transparent sm:px-8 sm:pb-0 sm:backdrop-blur-none"
    >
      <ul className={`grid ${COLONNES[liens.length] ?? "grid-cols-4"} sm:flex sm:flex-wrap sm:gap-2`}>
        {liens.map((l) => {
          const actif = estActif(l, chemin);
          return (
            <li key={l.href}>
              <Link
                href={l.href}
                aria-current={actif ? "page" : undefined}
                className={`flex min-h-14 flex-col items-center justify-center gap-0.5 ${TAILLE_LIBELLE[liens.length] ?? "text-sm"} font-medium sm:text-sm sm:tracking-normal transition-colors duration-300 sm:min-h-11 sm:flex-row sm:gap-2 sm:rounded-full sm:px-5 sm:ring-1 ${
                  actif ? "text-accent sm:bg-accent-doux sm:ring-transparent" : "text-encre-2 hover:text-encre sm:ring-trait sm:hover:bg-coque"
                }`}
              >
                <Icone nom={l.icone} className="size-6 sm:size-5" />
                {l.libelle}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
