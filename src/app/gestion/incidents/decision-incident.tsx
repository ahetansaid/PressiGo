"use client";

import { useActionState, useEffect, useId, useRef, useState } from "react";
import { decisionIncident, type EtatIncident } from "../actions";
import { Icone } from "@/components/icone";
import { CLASSE_CHAMP } from "@/components/partenaire/formulaire-client";
import { LIBELLE_ACTION_INCIDENT, TRANSITIONS_INCIDENT, type StatutIncident } from "@/domain/incident";

type Suite = Exclude<StatutIncident, "declare">;

const AIDE_NOTE: Record<Suite, string> = {
  en_traitement: "Facultatif. Exemple : nous examinons l'article avec le client.",
  resolu: "Obligatoire, envoyé au partenaire. Exemple : détachage refait, article rendu propre.",
  indemnise: "Obligatoire, envoyé au partenaire. Exemple : chemise remboursée au prix catalogue.",
};

/**
 * Suite à donner à un incident ouvert. Chaque choix ouvre un petit formulaire :
 * note (obligatoire pour clore), montant pour une indemnisation. Valeurs gardées en cas d'erreur.
 */
export function DecisionIncident({ incidentId, numero, statut }: { incidentId: string; numero: string; statut: StatutIncident }) {
  const [choix, setChoix] = useState<Suite | null>(null);
  const suites = TRANSITIONS_INCIDENT[statut] as readonly Suite[];
  if (suites.length === 0) return null;

  if (!choix) {
    return (
      <div className="flex flex-wrap gap-2">
        {suites.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setChoix(s)}
            aria-label={`${LIBELLE_ACTION_INCIDENT[s]} : incident ${numero}`}
            className={
              s === "en_traitement"
                ? "inline-flex min-h-12 items-center gap-2 rounded-full px-5 font-medium ring-1 ring-trait hover:bg-coque"
                : "inline-flex min-h-12 items-center gap-2 rounded-full bg-accent px-5 font-semibold text-sur-accent"
            }
          >
            <Icone nom={s === "en_traitement" ? "main" : s === "resolu" ? "check" : "portefeuille"} />
            {LIBELLE_ACTION_INCIDENT[s]}
          </button>
        ))}
      </div>
    );
  }

  // une clé par choix : changer d'action repart d'un formulaire vierge, sans l'erreur de la précédente
  return <FormulaireSuite key={choix} incidentId={incidentId} numero={numero} choix={choix} onAnnuler={() => setChoix(null)} />;
}

function FormulaireSuite({ incidentId, numero, choix, onAnnuler }: { incidentId: string; numero: string; choix: Suite; onAnnuler: () => void }) {
  const [etat, action, envoi] = useActionState<EtatIncident, FormData>(decisionIncident, null);
  const ids = { note: useId(), aideNote: useId(), montant: useId(), msg: useId() };
  const formRef = useRef<HTMLFormElement>(null);

  // à l'ouverture : premier champ ; après une erreur : le champ fautif
  useEffect(() => {
    const nom = etat?.champ ?? (choix === "indemnise" ? "montant" : "note");
    const champ = formRef.current?.elements.namedItem(nom);
    if (champ instanceof HTMLInputElement || champ instanceof HTMLTextAreaElement) champ.focus();
  }, [choix, etat]);

  const erreur = etat;
  const invalide = (c: string) => (erreur?.champ === c ? true : undefined);
  const decrit = (c: string, aide?: string) => [aide, erreur?.champ === c ? ids.msg : undefined].filter(Boolean).join(" ") || undefined;

  return (
    <form ref={formRef} action={action} noValidate className="grid gap-4 rounded-2xl bg-creux p-4 ring-1 ring-trait">
      <input type="hidden" name="incidentId" value={incidentId} />
      <input type="hidden" name="statut" value={choix} />
      <p className="font-semibold">
        {LIBELLE_ACTION_INCIDENT[choix]} l&apos;incident {numero}
      </p>

      {choix === "indemnise" ? (
        <div className="grid gap-1.5">
          <label htmlFor={ids.montant} className="font-medium">
            Montant de l&apos;indemnisation <span className="text-sm font-normal text-encre-2">(obligatoire, en francs)</span>
          </label>
          <input
            id={ids.montant}
            name="montant"
            inputMode="numeric"
            autoComplete="off"
            placeholder="5 000"
            defaultValue={erreur?.valeurs.montant}
            key={`montant-${erreur?.valeurs.montant ?? ""}`}
            aria-invalid={invalide("montant")}
            aria-describedby={decrit("montant")}
            className={`${CLASSE_CHAMP} font-mono text-lg sm:max-w-xs`}
          />
        </div>
      ) : null}

      <div className="grid gap-1.5">
        <label htmlFor={ids.note} className="font-medium">
          {choix === "en_traitement" ? "Note pour le partenaire" : "Ce qui a été fait"}
        </label>
        <textarea
          id={ids.note}
          name="note"
          rows={3}
          maxLength={500}
          defaultValue={erreur?.valeurs.note}
          key={`note-${erreur?.valeurs.note ?? ""}`}
          aria-invalid={invalide("note")}
          aria-describedby={decrit("note", ids.aideNote)}
          className={`${CLASSE_CHAMP} py-3`}
        />
        <p id={ids.aideNote} className="text-sm text-encre-2">
          {AIDE_NOTE[choix]}
        </p>
      </div>

      <div id={ids.msg} role="alert" className="empty:hidden">
        {erreur ? (
          <p className="flex items-start gap-2 rounded-2xl bg-alerte-fond px-4 py-3 text-alerte">
            <Icone nom="alerte" className="mt-0.5 size-5" />
            <span>{erreur.message}</span>
          </p>
        ) : null}
      </div>

      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={envoi} className="inline-flex min-h-12 items-center gap-2 rounded-full bg-accent px-5 font-semibold text-sur-accent disabled:opacity-60">
          <Icone nom="check" />
          {envoi ? "Enregistrement…" : "Enregistrer et prévenir le partenaire"}
        </button>
        <button type="button" onClick={onAnnuler} className="inline-flex min-h-12 items-center rounded-full px-5 font-medium ring-1 ring-trait hover:bg-coque">
          Annuler
        </button>
      </div>
    </form>
  );
}
