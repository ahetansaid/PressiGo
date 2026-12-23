import { NavigationEspace } from "../espace/navigation-espace";

/** Menu gestionnaire. */
export function NavigationGestion() {
  return (
    <NavigationEspace
      libelle="Espace gestion"
      liens={[
        { href: "/gestion", libelle: "Accueil", icone: "graphique", exact: true },
        { href: "/gestion/paiements", libelle: "Paiements", icone: "portefeuille" },
        { href: "/gestion/partenaires", libelle: "Partenaires", icone: "groupe" },
        { href: "/gestion/incidents", libelle: "Incidents", icone: "alerte" },
        { href: "/gestion/finances", libelle: "Finances", icone: "journal" },
      ]}
    />
  );
}
