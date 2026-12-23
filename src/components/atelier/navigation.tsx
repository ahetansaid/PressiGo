import { NavigationEspace } from "../espace/navigation-espace";

/** Menu atelier : barre basse sur téléphone, onglets sur tablette (l'écran du comptoir). */
export function NavigationAtelier() {
  return (
    <NavigationEspace
      libelle="Espace atelier"
      liens={[
        { href: "/atelier", libelle: "Tableau", icone: "tri", exact: true, aussiActifSur: ["/atelier/commandes"] },
        { href: "/atelier/remises", libelle: "Remises", icone: "sac" },
        { href: "/atelier/incidents", libelle: "Incidents", icone: "alerte" },
      ]}
    />
  );
}
