"use client";

import { useActionState, useEffect, useId, useRef } from "react";
import { enregistrerReglages, type EtatReglages } from "../actions";
import { Champ, Message } from "@/components/admin/champs";
import { Icone } from "@/components/icone";

type Initial = { nom: string; telephone: string; adresse: string; seuilSoldePartenaire: number; delaiEtapeBloqueeHeures: number; delaiStandardHeures: number };

export function FormulaireReglages({ r }: { r: Initial }) {
  const [etat, action, envoi] = useActionState<EtatReglages, FormData>(enregistrerReglages, null);
  const ids = { nom: useId(), tel: useId(), adr: useId(), seuil: useId(), bloque: useId(), standard: useId(), msg: useId() };
  const formRef = useRef<HTMLFormElement>(null);
  const erreur = etat && !etat.ok ? etat : null;
  const v = (cle: keyof Initial) => erreur?.valeurs[cle] ?? String(r[cle]);

  useEffect(() => {
    if (!erreur?.champ) return;
    const champ = formRef.current?.elements.namedItem(erreur.champ);
    if (champ instanceof HTMLInputElement) champ.focus();
  }, [erreur]);

  return (
    <form ref={formRef} action={action} noValidate className="grid gap-8">
      <fieldset className="grid gap-5">
        <legend className="mb-2 text-xl font-semibold">Le pressing</legend>
        <Champ id={ids.nom} nom="nom" libelle="Nom" obligatoire erreur={erreur} idMessage={ids.msg} valeur={v("nom")} maxLength={80} />
        <div className="grid gap-5 sm:grid-cols-2">
          <Champ id={ids.tel} nom="telephone" libelle="Téléphone" erreur={erreur} idMessage={ids.msg} valeur={v("telephone")} type="tel" inputMode="tel" placeholder="01 21 30 40 50" />
          <Champ id={ids.adr} nom="adresse" libelle="Adresse" erreur={erreur} idMessage={ids.msg} valeur={v("adresse")} maxLength={160} />
        </div>
      </fieldset>
      <fieldset className="grid gap-5">
        <legend className="mb-2 text-xl font-semibold">Alertes et délais</legend>
        <Champ
          id={ids.seuil}
          nom="seuilSoldePartenaire"
          libelle="Seuil d'alerte des soldes partenaires"
          obligatoire
          erreur={erreur}
          idMessage={ids.msg}
          valeur={v("seuilSoldePartenaire")}
          inputMode="numeric"
          aide="En francs. Au-delà, le gestionnaire est alerté et peut envoyer un rappel."
          className="font-mono sm:max-w-xs"
        />
        <div className="grid gap-5 sm:grid-cols-2">
          <Champ
            id={ids.bloque}
            nom="delaiEtapeBloqueeHeures"
            libelle="Alerte « étape bloquée » après"
            obligatoire
            erreur={erreur}
            idMessage={ids.msg}
            valeur={v("delaiEtapeBloqueeHeures")}
            inputMode="numeric"
            aide="En heures sans validation à l'atelier. Exemple : 24."
            className="font-mono"
          />
          <Champ
            id={ids.standard}
            nom="delaiStandardHeures"
            libelle="Délai de traitement standard"
            obligatoire
            erreur={erreur}
            idMessage={ids.msg}
            valeur={v("delaiStandardHeures")}
            inputMode="numeric"
            aide="En heures. Sert à proposer la date promise aux partenaires. Exemple : 48."
            className="font-mono"
          />
        </div>
      </fieldset>
      <Message id={ids.msg} etat={etat} />
      <button
        type="submit"
        disabled={envoi}
        className="inline-flex min-h-[52px] w-full items-center justify-between rounded-full bg-accent py-1.5 pr-1.5 pl-6 font-semibold text-sur-accent disabled:opacity-60 sm:w-fit sm:gap-6"
      >
        {envoi ? "Enregistrement…" : "Enregistrer les réglages"}
        <span className="grid size-10 place-items-center rounded-full bg-sur-accent/15">
          <Icone nom="check" />
        </span>
      </button>
    </form>
  );
}
