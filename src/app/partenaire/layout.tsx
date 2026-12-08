import { Espace } from "@/components/espace/espace";
import { NavigationPartenaire } from "@/components/partenaire/navigation";

/**
 * Arriver dans l'espace attend la vérification de session, volontairement : pas de
 * `use cache: private` sur l'utilisateur, sinon un compte suspendu garderait jusqu'à
 * 5 min un écran préchargé. Les navigations entre pages partenaire restent validées.
 */
export const instant = false;

/** Toutes les pages partenaire passent par la même vérification de session et de rôle. */
export default function LayoutPartenaire({ children }: LayoutProps<"/partenaire">) {
  return (
    <Espace role="partenaire" navigation={<NavigationPartenaire />}>
      {children}
    </Espace>
  );
}
