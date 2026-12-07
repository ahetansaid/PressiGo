"use client";

import { useId, useState } from "react";
import { Icone } from "@/components/icone";
import { CLASSE_CHAMP, FormulaireClient } from "@/components/partenaire/formulaire-client";
import { formaterTelephone } from "@/domain/telephone";
import type { ResumeClient } from "@/lib/services/lectures-partenaire";

export function CarnetClients({ clients }: { clients: ResumeClient[] }) {
  const [recherche, setRecherche] = useState("");
  const [ajout, setAjout] = useState(false);
  const idRecherche = useId();
  const q = recherche.trim().toLowerCase();
  const filtres = clients.filter((c) => `${c.nom} ${c.quartier ?? ""} ${c.telephone}`.toLowerCase().includes(q));

  return (
    <div className="mx-auto grid max-w-3xl gap-5">
      <div className="flex items-end justify-between gap-3">
        <h1 className="font-display text-[clamp(2.25rem,6vw,3.5rem)] leading-none tracking-[-0.02em]">Mes clients</h1>
        <span className="font-mono text-encre-2">{clients.length}</span>
      </div>

      <button
        type="button"
        onClick={() => setAjout((v) => !v)}
        aria-expanded={ajout}
        className="inline-flex min-h-12 w-fit items-center gap-2 rounded-full px-5 font-semibold ring-1 ring-trait hover:bg-coque"
      >
        <Icone nom={ajout ? "moins" : "plus"} /> Ajouter un client
      </button>
      {ajout ? (
        <div className="rounded-3xl bg-creux p-5 ring-1 ring-trait">
          <FormulaireClient />
        </div>
      ) : null}

      {clients.length > 0 ? (
        <div className="grid gap-1.5">
          <label htmlFor={idRecherche} className="font-medium">
            Rechercher un client
          </label>
          <input
            id={idRecherche}
            type="search"
            value={recherche}
            onChange={(e) => setRecherche(e.target.value)}
            placeholder="Nom, quartier ou téléphone"
            className={CLASSE_CHAMP}
          />
        </div>
      ) : (
        <p className="rounded-2xl bg-creux px-5 py-4 text-encre-2 ring-1 ring-trait">Votre carnet est vide pour le moment.</p>
      )}

      <p className="sr-only" aria-live="polite">
        {q ? `${filtres.length} client${filtres.length > 1 ? "s" : ""} trouvé${filtres.length > 1 ? "s" : ""}` : ""}
      </p>
      <ul className="grid gap-2">
        {filtres.map((c) => (
          <li key={c.id} className="flex items-center gap-3 rounded-2xl bg-surface px-4 py-3 ring-1 ring-trait">
            <Icone nom="personne" className="size-6 text-encre-2" />
            <div className="min-w-0 flex-1">
              <p className="font-medium">{c.nom}</p>
              <p className="text-sm text-encre-2">
                {c.quartier ? `${c.quartier} · ` : ""}
                {c.commandes} commande{c.commandes > 1 ? "s" : ""}
              </p>
            </div>
            <a href={`tel:${c.telephone}`} className="inline-flex min-h-11 items-center font-mono text-sm text-accent underline-offset-4 hover:underline">
              {formaterTelephone(c.telephone)}
            </a>
          </li>
        ))}
      </ul>
      {q && filtres.length === 0 ? <p className="text-encre-2">Aucun client ne correspond à « {recherche} ».</p> : null}
    </div>
  );
}
