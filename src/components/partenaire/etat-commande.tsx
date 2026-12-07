import { Icone, type NomIcone } from "../icone";
import { ETAPES, type Etape, type StatutCommande } from "@/domain/commande/machine";

export const LIBELLE_ETAPE: Record<Etape, string> = {
  etiquetage: "Étiquetage",
  lavage: "Lavage",
  tri: "Tri",
  repassage: "Repassage",
  rangement: "Rangement",
};

const TEINTES = {
  attente: "bg-attente-fond text-attente",
  accent: "bg-accent-doux text-accent",
  ok: "bg-ok-fond text-ok",
  alerte: "bg-alerte-fond text-alerte",
  neutre: "bg-creux text-encre-2 ring-1 ring-trait",
} as const;

function presentation(statut: StatutCommande, retard: number): { libelle: string; icone: NomIcone; teinte: keyof typeof TEINTES } {
  switch (statut) {
    case "transmise":
      return { libelle: "Dépôt à faire", icone: "horloge", teinte: "attente" };
    case "en_traitement":
      return retard > 0
        ? { libelle: `En retard · ${retard} j`, icone: "alerte", teinte: "alerte" }
        : { libelle: "En cours", icone: "goutte", teinte: "accent" };
    case "prete":
      return { libelle: "Prête à récupérer", icone: "check", teinte: "ok" };
    case "remise_partenaire":
      return { libelle: "À remettre au client", icone: "sac", teinte: "accent" };
    case "cloturee":
      return { libelle: "Clôturée", icone: "check", teinte: "neutre" };
    case "annulee":
      return { libelle: "Annulée", icone: "moins", teinte: "neutre" };
  }
}

/** État d'une commande : toujours icône + texte, jamais la couleur seule. */
export function EtatCommande({ statut, retard = 0 }: { statut: StatutCommande; retard?: number }) {
  const p = presentation(statut, retard);
  return (
    <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-sm font-medium ${TEINTES[p.teinte]}`}>
      <Icone nom={p.icone} className="size-4" />
      {p.libelle}
    </span>
  );
}

/** Avancement dans les 5 étapes de l'atelier (la phrase dit la même chose que les barres). */
export function BarreEtapes({ etape }: { etape: Etape }) {
  const i = ETAPES.indexOf(etape);
  return (
    <div className="mt-3">
      <div className="grid grid-cols-5 gap-1" aria-hidden="true">
        {ETAPES.map((e, k) => (
          <span key={e} className={`h-1.5 rounded-full ${k < i ? "bg-ok" : k === i ? "bg-accent" : "bg-trait"}`} />
        ))}
      </div>
      <p className="mt-1.5 text-sm text-encre-2">
        Étape {i + 1} sur 5 : {LIBELLE_ETAPE[etape].toLowerCase()} en cours
      </p>
    </div>
  );
}
