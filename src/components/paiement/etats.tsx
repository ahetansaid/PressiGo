import { Icone, type NomIcone } from "../icone";
import { LIBELLE_STATUT_PAIEMENT, type SituationSolde, type StatutPaiement } from "@/domain/paiement";
import type { StatutReglement } from "@/domain/montants";

const TEINTES = {
  attente: "bg-attente-fond text-attente",
  ok: "bg-ok-fond text-ok",
  alerte: "bg-alerte-fond text-alerte",
  accent: "bg-accent-doux text-accent",
  neutre: "bg-creux text-encre-2 ring-1 ring-trait",
} as const;

/** Pastille : toujours icône + texte, jamais la couleur seule. */
function Pastille({ icone, teinte, children }: { icone: NomIcone; teinte: keyof typeof TEINTES; children: React.ReactNode }) {
  return (
    <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-sm font-medium ${TEINTES[teinte]}`}>
      <Icone nom={icone} className="size-4" />
      {children}
    </span>
  );
}

export function EtatPaiement({ statut }: { statut: StatutPaiement }) {
  const p = { declare: ["horloge", "attente"], confirme: ["check", "ok"], rejete: ["alerte", "alerte"] } as const;
  return (
    <Pastille icone={p[statut][0]} teinte={p[statut][1]}>
      {LIBELLE_STATUT_PAIEMENT[statut]}
    </Pastille>
  );
}

export const LIBELLE_SITUATION: Record<SituationSolde, string> = {
  a_jour: "À jour",
  sous_seuil: "Solde en cours",
  au_dessus: "Au-dessus du seuil",
};

export function EtatSituation({ situation }: { situation: SituationSolde }) {
  const p = { a_jour: ["check", "ok"], sous_seuil: ["horloge", "accent"], au_dessus: ["alerte", "alerte"] } as const;
  return (
    <Pastille icone={p[situation][0]} teinte={p[situation][1]}>
      {LIBELLE_SITUATION[situation]}
    </Pastille>
  );
}

export function EtatReglement({ reglement }: { reglement: StatutReglement }) {
  const p = {
    non_paye: ["horloge", "attente", "À régler"],
    partiel: ["moins", "accent", "Réglée en partie"],
    paye: ["check", "ok", "Réglée"],
  } as const;
  return (
    <Pastille icone={p[reglement][0]} teinte={p[reglement][1]}>
      {p[reglement][2]}
    </Pastille>
  );
}
