"use client";

import { useActionState, useEffect, useId, useRef, useState } from "react";
import { declarerMonPaiement, type EtatPaiementSaisi } from "../actions";
import { Icone } from "@/components/icone";
import { CLASSE_CHAMP } from "@/components/partenaire/formulaire-client";
import { LIBELLE_MODE_PAIEMENT, MODES_PAIEMENT, type ModePaiement } from "@/domain/paiement";

/**
 * Déclaration d'un versement fait au pressing. Valeurs conservées en cas d'erreur,
 * champ fautif désigné et focalisé ; la référence n'est demandée que pour le mobile money.
 */
export function FormulairePaiement() {
  const [etat, action, envoi] = useActionState<EtatPaiementSaisi, FormData>(declarerMonPaiement, null);
  const ids = { montant: useId(), aide: useId(), reference: useId(), aideRef: useId(), msg: useId() };
  const formRef = useRef<HTMLFormElement>(null);
  const erreur = etat && !etat.ok ? etat : null;
  const [mode, setMode] = useState<ModePaiement>("especes");

  useEffect(() => {
    if (!etat) return;
    if (etat.ok) {
      formRef.current?.reset(); // l'événement « reset » remet aussi le moyen de paiement par défaut
    } else {
      const champ = etat.champ ? formRef.current?.elements.namedItem(etat.champ) : null;
      if (champ instanceof HTMLInputElement) champ.focus();
      else if (champ instanceof RadioNodeList) (champ[0] as HTMLInputElement | undefined)?.focus();
    }
  }, [etat]);

  const invalide = (champ: string) => (erreur?.champ === champ ? true : undefined);
  const decrit = (champ: string, aide?: string) => [aide, erreur?.champ === champ ? ids.msg : undefined].filter(Boolean).join(" ") || undefined;

  return (
    <form ref={formRef} action={action} onReset={() => setMode("especes")} noValidate className="grid gap-5">
      <div className="grid gap-1.5">
        <label htmlFor={ids.montant} className="font-medium">
          Montant versé <span className="text-sm font-normal text-encre-2">(obligatoire, en francs)</span>
        </label>
        <input
          id={ids.montant}
          name="montant"
          inputMode="numeric"
          autoComplete="off"
          placeholder="15 000"
          defaultValue={erreur?.valeurs.montant}
          key={`montant-${erreur?.valeurs.montant ?? ""}`}
          aria-invalid={invalide("montant")}
          aria-describedby={decrit("montant", ids.aide)}
          className={`${CLASSE_CHAMP} font-mono text-lg`}
        />
        <p id={ids.aide} className="text-sm text-encre-2">
          Le montant que vous avez réellement remis ou envoyé au pressing.
        </p>
      </div>

      <fieldset className="grid gap-2" aria-invalid={invalide("mode")} aria-describedby={decrit("mode")}>
        <legend className="mb-1.5 font-medium">
          Moyen de paiement <span className="text-sm font-normal text-encre-2">(obligatoire)</span>
        </legend>
        <div className="grid gap-2 sm:grid-cols-3">
          {MODES_PAIEMENT.map((m) => (
            <label
              key={m}
              className="flex min-h-12 cursor-pointer items-center gap-3 rounded-2xl bg-surface px-4 ring-1 ring-trait has-[:checked]:bg-accent-doux has-[:checked]:ring-2 has-[:checked]:ring-accent has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent"
            >
              <input
                type="radio"
                name="mode"
                value={m}
                defaultChecked={(erreur?.valeurs.mode || "especes") === m}
                key={`${m}-${erreur?.valeurs.mode ?? ""}`}
                onChange={() => setMode(m)}
                className="size-5 accent-[var(--accent)]"
              />
              {LIBELLE_MODE_PAIEMENT[m]}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="grid gap-1.5">
        <label htmlFor={ids.reference} className="font-medium">
          Référence de la transaction{" "}
          <span className="text-sm font-normal text-encre-2">{mode === "mobile_money" ? "(obligatoire pour le mobile money)" : "(facultatif)"}</span>
        </label>
        <input
          id={ids.reference}
          name="reference"
          autoComplete="off"
          maxLength={60}
          defaultValue={erreur?.valeurs.reference}
          key={`reference-${erreur?.valeurs.reference ?? ""}`}
          aria-invalid={invalide("reference")}
          aria-describedby={decrit("reference", ids.aideRef)}
          className={CLASSE_CHAMP}
        />
        <p id={ids.aideRef} className="text-sm text-encre-2">
          Le numéro reçu par SMS après l&apos;envoi : il permet au pressing de retrouver votre versement.
        </p>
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
        className="inline-flex min-h-[52px] w-full items-center justify-between rounded-full bg-accent py-1.5 pr-1.5 pl-6 font-semibold text-sur-accent disabled:opacity-60 sm:w-fit sm:gap-6"
      >
        {envoi ? "Envoi…" : "Déclarer ce paiement"}
        <span className="grid size-10 place-items-center rounded-full bg-sur-accent/15">
          <Icone nom="check" />
        </span>
      </button>
    </form>
  );
}
