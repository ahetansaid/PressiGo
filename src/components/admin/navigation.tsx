import { NavigationEspace } from "../espace/navigation-espace";

/** Menu administrateur. */
export function NavigationAdmin() {
  return (
    <NavigationEspace
      libelle="Espace administration"
      liens={[
        { href: "/admin", libelle: "Accueil", icone: "graphique", exact: true },
        { href: "/admin/comptes", libelle: "Comptes", icone: "groupe" },
        { href: "/admin/catalogue", libelle: "Catalogue", icone: "etiquette" },
        { href: "/admin/journal", libelle: "Journal", icone: "journal" },
        { href: "/admin/reglages", libelle: "Réglages", icone: "bouclier" },
      ]}
    />
  );
}
