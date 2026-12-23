"use client";

import { useActionState } from "react";
import { rappelerSolde, type EtatRappel } from "../actions";
import { Icone } from "@/components/icone";

/** Envoie au partenaire une notification « rappel de solde » ; le résultat s'annonce sur place. */
export function BoutonRappel({ partenaireId, nom }: { partenaireId: string; nom: string }) {
  const [etat, action, envoi] = useActionState<EtatRappel, FormData>(rappelerSolde, null);
  return (
    <form action={action} className="mt-2 grid gap-1.5">
      <input type="hidden" name="partenaireId" value={partenaireId} />
      {etat?.ok ? null : (
        <button
          type="submit"
          disabled={envoi}
          aria-label={`Envoyer un rappel à ${nom}`}
          className="inline-flex min-h-11 w-fit items-center gap-2 rounded-full px-4 text-sm font-medium ring-1 ring-trait hover:bg-coque disabled:opacity-60"
        >
          <Icone nom="cloche" className="size-4" />
          {envoi ? "Envoi…" : "Envoyer un rappel"}
        </button>
      )}
      <p role={etat && !etat.ok ? "alert" : "status"} className="text-sm empty:hidden">
        {etat ? (
          <span className={`inline-flex items-start gap-1.5 ${etat.ok ? "text-ok" : "text-alerte"}`}>
            <Icone nom={etat.ok ? "check" : "alerte"} className="mt-0.5 size-4 shrink-0" />
            {etat.message}
          </span>
        ) : null}
      </p>
    </form>
  );
}
