import { NavigationAtelier } from "@/components/atelier/navigation";
import { Espace } from "@/components/espace/espace";

// vérification de session toujours fraîche : voir src/app/partenaire/layout.tsx
export const instant = false;

/** Toutes les pages atelier passent par la même vérification de session et de rôle (blanchisseur). */
export default function LayoutAtelier({ children }: LayoutProps<"/atelier">) {
  return (
    <Espace role="blanchisseur" navigation={<NavigationAtelier />}>
      {children}
    </Espace>
  );
}
