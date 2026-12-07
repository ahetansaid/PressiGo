"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icone, type NomIcone } from "../icone";

const LIENS: { href: string; libelle: string; icone: NomIcone; actif: (p: string) => boolean }[] = [
  { href: "/partenaire", libelle: "Commandes", icone: "sac", actif: (p) => p === "/partenaire" || p.startsWith("/partenaire/commandes") },
  { href: "/partenaire/nouvelle", libelle: "Nouvelle", icone: "plus", actif: (p) => p.startsWith("/partenaire/nouvelle") },
  { href: "/partenaire/clients", libelle: "Clients", icone: "groupe", actif: (p) => p.startsWith("/partenaire/clients") },
];

/** Menu partenaire : barre basse sur téléphone (pouce), rangée d'onglets à partir de la tablette. */
export function NavigationPartenaire() {
  const chemin = usePathname();
  return (
    <nav
      aria-label="Espace partenaire"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-trait bg-surface/95 pb-[env(safe-area-inset-bottom,0px)] backdrop-blur-xl sm:static sm:mx-auto sm:mt-6 sm:w-full sm:max-w-6xl sm:border-0 sm:bg-transparent sm:px-8 sm:pb-0 sm:backdrop-blur-none"
    >
      <ul className="grid grid-cols-3 sm:flex sm:gap-2">
        {LIENS.map((l) => {
          const actif = l.actif(chemin);
          return (
            <li key={l.href}>
              <Link
                href={l.href}
                aria-current={actif ? "page" : undefined}
                className={`flex min-h-14 flex-col items-center justify-center gap-0.5 text-sm font-medium transition-colors duration-300 sm:min-h-11 sm:flex-row sm:gap-2 sm:rounded-full sm:px-5 sm:ring-1 ${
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
