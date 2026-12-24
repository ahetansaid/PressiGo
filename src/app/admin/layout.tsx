import { NavigationAdmin } from "@/components/admin/navigation";
import { Espace } from "@/components/espace/espace";

// vérification de session toujours fraîche : voir src/app/partenaire/layout.tsx
export const instant = false;

/** Toutes les pages d'administration passent par la même vérification de session et de rôle (admin). */
export default function LayoutAdmin({ children }: LayoutProps<"/admin">) {
  return (
    <Espace role="admin" navigation={<NavigationAdmin />}>
      {children}
    </Espace>
  );
}
