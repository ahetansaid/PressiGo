import Link from "next/link";
import type { Periode } from "@/domain/finances";

/** Deux vues de Finances, qui gardent la période choisie. */
export function OngletsFinances({ actif, periode }: { actif: "situation" | "depenses"; periode: Periode }) {
  const q = `?du=${periode.du}&au=${periode.au}`;
  const onglets = [
    { cle: "situation", href: `/gestion/finances${q}`, libelle: "Situation et mouvements" },
    { cle: "depenses", href: `/gestion/finances/depenses${q}`, libelle: "Dépenses et achats" },
  ] as const;
  return (
    <nav aria-label="Vues des finances">
      <ul className="flex flex-wrap gap-2">
        {onglets.map((o) => (
          <li key={o.cle}>
            <Link
              href={o.href}
              aria-current={o.cle === actif ? "page" : undefined}
              className="inline-flex min-h-11 items-center rounded-full px-4 font-medium ring-1 ring-trait hover:bg-coque aria-[current=page]:bg-encre aria-[current=page]:text-surface aria-[current=page]:ring-encre"
            >
              {o.libelle}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
