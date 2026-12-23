import { NavigationEspace } from "../espace/navigation-espace";

/** Menu partenaire. */
export function NavigationPartenaire() {
  return (
    <NavigationEspace
      libelle="Espace partenaire"
      liens={[
        { href: "/partenaire", libelle: "Commandes", icone: "sac", exact: true, aussiActifSur: ["/partenaire/commandes"] },
        { href: "/partenaire/nouvelle", libelle: "Nouvelle", icone: "plus" },
        { href: "/partenaire/clients", libelle: "Clients", icone: "groupe" },
        { href: "/partenaire/solde", libelle: "Solde", icone: "portefeuille" },
      ]}
    />
  );
}
