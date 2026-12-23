import { Espace } from "@/components/espace/espace";
import { NavigationGestion } from "@/components/gestion/navigation";

// vérification de session toujours fraîche : voir src/app/partenaire/layout.tsx
export const instant = false;

/** Toutes les pages de gestion passent par la même vérification de session et de rôle (gestionnaire). */
export default function LayoutGestion({ children }: LayoutProps<"/gestion">) {
  return (
    <Espace role="gestionnaire" navigation={<NavigationGestion />}>
      {children}
    </Espace>
  );
}
