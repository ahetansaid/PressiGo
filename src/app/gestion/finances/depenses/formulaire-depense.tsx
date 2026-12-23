"use client";

import { useActionState, useEffect, useId, useRef } from "react";
import { nouvelleDepense, type EtatDepense } from "../../actions";
import { Icone } from "@/components/icone";
import { CLASSE_CHAMP } from "@/components/partenaire/formulaire-client";
import { CATEGORIES_DEPENSE, LIBELLE_CATEGORIE_DEPENSE } from "@/domain/finances";

/** Saisie d'une dépense. Valeurs conservées en cas d'erreur, champ fautif désigné et focalisé. */
export function FormulaireDepense({ aujourdHui }: { aujourdHui: string }) {
  const [etat, action, envoi] = useActionState<EtatDepense, FormData>(nouvelleDepense, null);
  const ids = { categorie: useId(), libelle: useId(), montant: useId(), date: useId(), aideDate: useId(), msg: useId() };
  const formRef = useRef<HTMLFormElement>(null);
  const erreur = etat && !etat.ok ? etat : null;

  useEffect(() => {
    if (!etat) return;
    if (etat.ok) {
      formRef.current?.reset();
      return;
    }
    const champ = etat.champ ? formRef.current?.elements.namedItem(etat.champ) : null;
    if (champ instanceof HTMLInputElement || champ instanceof HTMLSelectElement) champ.focus();
  }, [etat]);

  const invalide = (c: string) => (erreur?.champ === c ? true : undefined);
  const decrit = (c: string, aide?: string) => [aide, erreur?.champ === c ? ids.msg : undefined].filter(Boolean).join(" ") || undefined;
  const v = erreur?.valeurs;

  return (
    <form ref={formRef} action={action} noValidate className="grid gap-5">
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="grid gap-1.5">
          <label htmlFor={ids.categorie} className="font-medium">
            Type de dépense <span className="text-sm font-normal text-encre-2">(obligatoire)</span>
          </label>
          <select
            id={ids.categorie}
            name="categorie"
            defaultValue={v?.categorie || "consommables"}
            key={`categorie-${v?.categorie ?? ""}`}
            aria-invalid={invalide("categorie")}
            aria-describedby={decrit("categorie")}
            className={CLASSE_CHAMP}
          >
            {CATEGORIES_DEPENSE.map((c) => (
              <option key={c} value={c}>
                {LIBELLE_CATEGORIE_DEPENSE[c]}
              </option>
            ))}
          </select>
        </div>
        <div className="grid gap-1.5">
          <label htmlFor={ids.date} className="font-medium">
            Date de la dépense <span className="text-sm font-normal text-encre-2">(obligatoire)</span>
          </label>
          <input
            id={ids.date}
            type="date"
            name="dateDepense"
            max={aujourdHui}
            defaultValue={v?.dateDepense || aujourdHui}
            key={`date-${v?.dateDepense ?? ""}`}
            aria-invalid={invalide("dateDepense")}
            aria-describedby={decrit("dateDepense", ids.aideDate)}
            className={CLASSE_CHAMP}
          />
          <p id={ids.aideDate} className="text-sm text-encre-2">
            Le jour du paiement, au plus un an en arrière.
          </p>
        </div>
      </div>

      <div className="grid gap-1.5">
        <label htmlFor={ids.libelle} className="font-medium">
          Description <span className="text-sm font-normal text-encre-2">(obligatoire)</span>
        </label>
        <input
          id={ids.libelle}
          name="libelle"
          autoComplete="off"
          maxLength={120}
          placeholder="10 kg de lessive"
          defaultValue={v?.libelle}
          key={`libelle-${v?.libelle ?? ""}`}
          aria-invalid={invalide("libelle")}
          aria-describedby={decrit("libelle")}
          className={CLASSE_CHAMP}
        />
      </div>

      <div className="grid gap-1.5">
        <label htmlFor={ids.montant} className="font-medium">
          Montant payé <span className="text-sm font-normal text-encre-2">(obligatoire, en francs)</span>
        </label>
        <input
          id={ids.montant}
          name="montant"
          inputMode="numeric"
          autoComplete="off"
          placeholder="12 500"
          defaultValue={v?.montant}
          key={`montant-${v?.montant ?? ""}`}
          aria-invalid={invalide("montant")}
          aria-describedby={decrit("montant")}
          className={`${CLASSE_CHAMP} font-mono text-lg sm:max-w-xs`}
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
        className="inline-flex min-h-[52px] w-full items-center justify-between rounded-full bg-accent py-1.5 pr-1.5 pl-6 font-semibold text-sur-accent disabled:opacity-60 sm:w-fit sm:gap-6"
      >
        {envoi ? "Enregistrement…" : "Enregistrer la dépense"}
        <span className="grid size-10 place-items-center rounded-full bg-sur-accent/15">
          <Icone nom="plus" />
        </span>
      </button>
    </form>
  );
}
