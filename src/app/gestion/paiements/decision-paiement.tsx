"use client";

import { useActionState, useEffect, useId, useRef, useState } from "react";
import { decider, type EtatTraitement } from "../actions";
import { Icone } from "@/components/icone";
import { CLASSE_CHAMP } from "@/components/partenaire/formulaire-client";

/**
 * Confirmer ou refuser un paiement déclaré. Le refus exige un motif, transmis au partenaire.
 * Après succès, l'action redirige : la page rechargée affiche le résultat en bandeau.
 */
export function DecisionPaiement({ paiementId, libelle }: { paiementId: string; libelle: string }) {
  const [etat, action, envoi] = useActionState<EtatTraitement, FormData>(decider, null);
  const [refus, setRefus] = useState(false);
  const ids = { motif: useId(), msg: useId() };
  const motifRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (etat?.champ === "motif") motifRef.current?.focus();
  }, [etat]);

  useEffect(() => {
    if (refus) motifRef.current?.focus();
  }, [refus]);

  const erreur = etat;

  return (
    <div className="grid gap-3">
      {refus ? (
        <form action={action} className="grid gap-3 rounded-2xl bg-creux p-4 ring-1 ring-trait">
          <input type="hidden" name="paiementId" value={paiementId} />
          <input type="hidden" name="type" value="rejeter" />
          <label htmlFor={ids.motif} className="font-medium">
            Motif du refus <span className="text-sm font-normal text-encre-2">(obligatoire, envoyé au partenaire)</span>
          </label>
          <textarea
            ref={motifRef}
            id={ids.motif}
            name="motif"
            rows={2}
            maxLength={300}
            aria-invalid={erreur?.champ === "motif" ? true : undefined}
            aria-describedby={erreur ? ids.msg : undefined}
            className={`${CLASSE_CHAMP} py-3`}
          />
          <Message etat={erreur} id={ids.msg} />
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={envoi} className="inline-flex min-h-12 items-center gap-2 rounded-full bg-alerte px-5 font-semibold text-surface disabled:opacity-60">
              <Icone nom="alerte" />
              {envoi ? "Envoi…" : "Refuser ce paiement"}
            </button>
            <button type="button" onClick={() => setRefus(false)} className="inline-flex min-h-12 items-center rounded-full px-5 font-medium ring-1 ring-trait hover:bg-coque">
              Annuler
            </button>
          </div>
        </form>
      ) : (
        <form action={action} className="flex flex-wrap gap-2">
          <input type="hidden" name="paiementId" value={paiementId} />
          <input type="hidden" name="type" value="confirmer" />
          <button
            type="submit"
            disabled={envoi}
            // le nom accessible commence par le texte visible (WCAG 2.5.3, commande vocale)
            aria-label={`Confirmer, l'argent est reçu : ${libelle}`}
            className="inline-flex min-h-12 items-center gap-2 rounded-full bg-ok px-5 font-semibold text-surface disabled:opacity-60"
          >
            <Icone nom="check" />
            {envoi ? "Confirmation…" : "Confirmer, l'argent est reçu"}
          </button>
          <button
            type="button"
            onClick={() => setRefus(true)}
            aria-label={`Refuser le paiement : ${libelle}`}
            className="inline-flex min-h-12 items-center gap-2 rounded-full px-5 font-medium text-alerte ring-1 ring-trait hover:bg-alerte-fond"
          >
            Refuser
          </button>
          <div className="basis-full">
            <Message etat={erreur} id={ids.msg} />
          </div>
        </form>
      )}
    </div>
  );
}

function Message({ etat, id }: { etat: EtatTraitement; id: string }) {
  return (
    <div id={id} role="alert" className="empty:hidden">
      {etat ? (
        <p className="flex items-start gap-2 rounded-2xl bg-alerte-fond px-4 py-3 text-alerte">
          <Icone nom="alerte" className="mt-0.5 size-5" />
          <span>{etat.message}</span>
        </p>
      ) : null}
    </div>
  );
}
