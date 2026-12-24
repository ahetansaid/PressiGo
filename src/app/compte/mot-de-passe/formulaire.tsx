"use client";

import { useActionState, useEffect, useId, useRef } from "react";
import { changerMotDePasse, type EtatMotDePasse } from "../actions";
import { Icone } from "@/components/icone";
import { CLASSE_CHAMP } from "@/components/partenaire/formulaire-client";

/**
 * Les mots de passe ne sont jamais renvoyés par le serveur : en cas d'erreur, les champs sont
 * vidés (le navigateur peut les retenir), et le champ fautif reçoit le focus.
 */
export function FormulaireMotDePasse() {
  const [etat, action, envoi] = useActionState<EtatMotDePasse, FormData>(changerMotDePasse, null);
  const ids = { actuel: useId(), nouveau: useId(), aide: useId(), confirmation: useId(), msg: useId() };
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (!etat) return;
    const champ = formRef.current?.elements.namedItem(etat.champ ?? "actuel");
    if (champ instanceof HTMLInputElement) champ.focus();
  }, [etat]);

  const invalide = (c: string) => (etat?.champ === c ? true : undefined);
  const decrit = (c: string, aide?: string) => [aide, etat?.champ === c ? ids.msg : undefined].filter(Boolean).join(" ") || undefined;

  return (
    <form ref={formRef} action={action} noValidate className="mt-8 grid gap-5">
      <div className="grid gap-1.5">
        <label htmlFor={ids.actuel} className="font-medium">
          Mot de passe actuel
        </label>
        <input
          id={ids.actuel}
          name="actuel"
          type="password"
          autoComplete="current-password"
          aria-invalid={invalide("actuel")}
          aria-describedby={decrit("actuel")}
          className={CLASSE_CHAMP}
        />
      </div>
      <div className="grid gap-1.5">
        <label htmlFor={ids.nouveau} className="font-medium">
          Nouveau mot de passe
        </label>
        <input
          id={ids.nouveau}
          name="nouveau"
          type="password"
          autoComplete="new-password"
          minLength={10}
          maxLength={128}
          aria-invalid={invalide("nouveau")}
          aria-describedby={decrit("nouveau", ids.aide)}
          className={CLASSE_CHAMP}
        />
        <p id={ids.aide} className="text-sm text-encre-2">
          Au moins 10 caractères. Une phrase courte que vous retenez facilement fait un bon mot de passe.
        </p>
      </div>
      <div className="grid gap-1.5">
        <label htmlFor={ids.confirmation} className="font-medium">
          Retapez le nouveau mot de passe
        </label>
        <input
          id={ids.confirmation}
          name="confirmation"
          type="password"
          autoComplete="new-password"
          maxLength={128}
          aria-invalid={invalide("confirmation")}
          aria-describedby={decrit("confirmation")}
          className={CLASSE_CHAMP}
        />
      </div>

      <div id={ids.msg} role="alert" className="empty:hidden">
        {etat ? (
          <p className="flex items-start gap-2 rounded-2xl bg-alerte-fond px-4 py-3 text-alerte">
            <Icone nom="alerte" className="mt-0.5 size-5 shrink-0" />
            <span>{etat.message}</span>
          </p>
        ) : null}
      </div>

      <button
        type="submit"
        disabled={envoi}
        className="inline-flex min-h-[52px] w-full items-center justify-between rounded-full bg-accent py-1.5 pr-1.5 pl-6 font-semibold text-sur-accent disabled:opacity-60"
      >
        {envoi ? "Enregistrement…" : "Enregistrer mon mot de passe"}
        <span className="grid size-10 place-items-center rounded-full bg-sur-accent/15">
          <Icone nom="check" />
        </span>
      </button>
    </form>
  );
}
