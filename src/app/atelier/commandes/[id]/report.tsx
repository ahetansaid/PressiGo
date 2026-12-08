"use client";

import { useActionState, useId, useState } from "react";
import { reporterTraitement, type EtatAction } from "../../actions";
import { Icone } from "@/components/icone";
import { CLASSE_CHAMP } from "@/components/partenaire/formulaire-client";

/** Report du traitement, possible seulement à l'étiquetage (document projet §4.2), avec une raison. */
export function ReporterTraitement({ commandeId }: { commandeId: string }) {
  const [ouvert, setOuvert] = useState(false);
  const [etat, action, envoi] = useActionState<EtatAction, FormData>(reporterTraitement, null);
  const ids = { motif: useId(), msg: useId() };

  return (
    <div className="grid gap-3">
      <button
        type="button"
        onClick={() => setOuvert((v) => !v)}
        aria-expanded={ouvert}
        className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full font-semibold ring-1 ring-trait hover:bg-coque"
      >
        <Icone nom="horloge" /> Reporter le traitement
      </button>
      {ouvert ? (
        <form action={action} className="grid gap-3 rounded-3xl bg-creux p-5 ring-1 ring-trait">
          <input type="hidden" name="commandeId" value={commandeId} />
          <label htmlFor={ids.motif} className="font-medium">
            Raison du report <span className="text-sm font-normal text-encre-2">(obligatoire)</span>
          </label>
          <textarea
            id={ids.motif}
            name="motif"
            rows={2}
            maxLength={500}
            required
            placeholder="Étiquettes épuisées, article à clarifier avec le partenaire…"
            aria-describedby={etat ? ids.msg : undefined}
            className={`${CLASSE_CHAMP} py-3`}
          />
          {etat ? (
            <p
              id={ids.msg}
              role={etat.ok ? "status" : "alert"}
              className={`flex items-start gap-2 rounded-2xl px-4 py-3 ${etat.ok ? "bg-ok-fond text-ok" : "bg-alerte-fond text-alerte"}`}
            >
              <Icone nom={etat.ok ? "check" : "alerte"} className="mt-0.5 size-5" />
              <span>{etat.message}</span>
            </p>
          ) : null}
          <button
            type="submit"
            disabled={envoi}
            className="inline-flex min-h-12 items-center justify-center rounded-full bg-encre px-5 font-semibold text-surface disabled:opacity-60"
          >
            {envoi ? "Report…" : "Confirmer le report"}
          </button>
        </form>
      ) : null}
    </div>
  );
}
