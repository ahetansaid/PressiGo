import { NavigationEspace } from "../espace/navigation-espace";

/** Menu gestionnaire (les écrans de l'étape 5b s'ajouteront ici). */
export function NavigationGestion() {
  return (
    <NavigationEspace
      libelle="Espace gestion"
      liens={[
        { href: "/gestion", libelle: "Accueil", icone: "graphique", exact: true },
        { href: "/gestion/paiements", libelle: "Paiements", icone: "portefeuille" },
        { href: "/gestion/partenaires", libelle: "Partenaires", icone: "groupe" },
      ]}
    />
  );
}
