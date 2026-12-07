"use client";

import { useActionState, useEffect, useId, useRef } from "react";
import { ajouterClient, type EtatClient } from "@/app/partenaire/actions";
import type { ClientCree } from "@/lib/services/commandes";
import { Icone } from "../icone";

export const CLASSE_CHAMP =
  "w-full min-h-12 rounded-2xl bg-surface px-4 text-base text-encre ring-1 ring-trait placeholder:text-encre-2/80 focus:outline-none focus:ring-2 focus:ring-accent aria-[invalid=true]:ring-2 aria-[invalid=true]:ring-alerte";

/**
 * Ajout d'un client au carnet. Les valeurs saisies sont conservées en cas d'erreur,
 * le champ fautif est désigné et reçoit le focus.
 */
export function FormulaireClient({ onCree }: { onCree?: (c: ClientCree) => void }) {
  const [etat, action, envoi] = useActionState<EtatClient, FormData>(ajouterClient, null);
  const ids = { nom: useId(), tel: useId(), quartier: useId(), msg: useId() };
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (!etat) return;
    if (etat.ok) {
      formRef.current?.reset();
      onCree?.(etat.client);
    } else if (etat.champ) {
      const champ = formRef.current?.elements.namedItem(etat.champ);
      if (champ instanceof HTMLInputElement) champ.focus();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [etat]);

  const erreur = etat && !etat.ok ? etat : null;
  const valeurs = erreur?.valeurs;
  const invalide = (champ: string) => (erreur?.champ === champ ? true : undefined);
  const decrit = (champ: string) => (erreur?.champ === champ ? ids.msg : undefined);

  return (
    <form ref={formRef} action={action} noValidate className="grid gap-4">
      <div className="grid gap-1.5">
        <label htmlFor={ids.nom} className="font-medium">
          Nom complet <span className="text-sm font-normal text-encre-2">(obligatoire)</span>
        </label>
        <input
          id={ids.nom}
          name="nom"
          autoComplete="off"
          defaultValue={valeurs?.nom}
          key={`nom-${valeurs?.nom ?? ""}`}
          aria-invalid={invalide("nom")}
          aria-describedby={decrit("nom")}
          className={CLASSE_CHAMP}
        />
      </div>
      <div className="grid gap-1.5">
        <label htmlFor={ids.tel} className="font-medium">
          Téléphone <span className="text-sm font-normal text-encre-2">(obligatoire)</span>
        </label>
        <input
          id={ids.tel}
          name="telephone"
          type="tel"
          inputMode="tel"
          autoComplete="off"
          placeholder="01 97 45 12 30"
          defaultValue={valeurs?.telephone}
          key={`tel-${valeurs?.telephone ?? ""}`}
          aria-invalid={invalide("telephone")}
          aria-describedby={decrit("telephone")}
          className={CLASSE_CHAMP}
        />
      </div>
      <div className="grid gap-1.5">
        <label htmlFor={ids.quartier} className="font-medium">
          Quartier <span className="text-sm font-normal text-encre-2">(facultatif)</span>
        </label>
        <input
          id={ids.quartier}
          name="quartier"
          autoComplete="off"
          defaultValue={valeurs?.quartier}
          key={`quartier-${valeurs?.quartier ?? ""}`}
          aria-invalid={invalide("quartier")}
          aria-describedby={decrit("quartier")}
          className={CLASSE_CHAMP}
        />
      </div>

      <div id={ids.msg} role={erreur ? "alert" : "status"} aria-live={erreur ? "assertive" : "polite"} className="empty:hidden">
        {etat ? (
          <p className={`flex items-start gap-2 rounded-2xl px-4 py-3 ${etat.ok ? "bg-ok-fond text-ok" : "bg-alerte-fond text-alerte"}`}>
            <Icone nom={etat.ok ? "check" : "alerte"} className="mt-0.5 size-5" />
            <span>{etat.message}</span>
          </p>
        ) : null}
      </div>

      <button
        type="submit"
        disabled={envoi}
        className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-encre px-6 font-semibold text-fond disabled:opacity-60"
      >
        <Icone nom="plus" />
        {envoi ? "Ajout en cours…" : "Ajouter ce client"}
      </button>
    </form>
  );
}
