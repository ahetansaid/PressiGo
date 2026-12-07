import { Espace } from "@/components/espace/espace";
import { NavigationPartenaire } from "@/components/partenaire/navigation";

/** Toutes les pages partenaire passent par la même vérification de session et de rôle. */
export default function LayoutPartenaire({ children }: LayoutProps<"/partenaire">) {
  return (
    <Espace role="partenaire" navigation={<NavigationPartenaire />}>
      {children}
    </Espace>
  );
}
