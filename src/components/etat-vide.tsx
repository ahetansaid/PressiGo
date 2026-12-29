import { PanierVide, PileLinge } from "./illustrations";

/**
 * État « rien ici » : petite illustration + phrase qui dit quoi faire ensuite.
 * `fini` : rien à faire parce que tout est fait (pile de linge plié) plutôt que rien du tout (panier vide).
 */
export function EtatVide({ children, fini = false }: { children: React.ReactNode; fini?: boolean }) {
  const Illustration = fini ? PileLinge : PanierVide;
  return (
    <div className="flex items-center gap-4 rounded-2xl bg-surface/70 px-4 py-3 shadow-douce ring-1 ring-trait">
      <Illustration className="w-16 shrink-0" />
      <p className="text-encre-2">{children}</p>
    </div>
  );
}
