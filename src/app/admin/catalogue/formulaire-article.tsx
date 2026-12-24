"use client";

import { useActionState, useEffect, useId, useRef } from "react";
import { enregistrerArticle, nouvelArticle, type EtatArticle } from "../actions";
import { Champ, Message } from "@/components/admin/champs";
import { Icone } from "@/components/icone";

type Initial = { id: string; code: string; nom: string; prixClient: number; prixPressing: number };

/** Ajout (sans `article`) ou modification d'un article du catalogue. */
export function FormulaireArticle({ article }: { article?: Initial }) {
  const [etat, action, envoi] = useActionState<EtatArticle, FormData>(article ? enregistrerArticle : nouvelArticle, null);
  const ids = { code: useId(), nom: useId(), client: useId(), pressing: useId(), msg: useId() };
  const formRef = useRef<HTMLFormElement>(null);
  const erreur = etat && !etat.ok ? etat : null;
  const v = (cle: string, defaut?: string | number) => erreur?.valeurs[cle] ?? (defaut === undefined ? undefined : String(defaut));

  useEffect(() => {
    if (!etat) return;
    if (etat.ok) {
      formRef.current?.reset();
      return;
    }
    const champ = etat.champ ? formRef.current?.elements.namedItem(etat.champ) : null;
    if (champ instanceof HTMLInputElement) champ.focus();
  }, [etat]);

  return (
    <form ref={formRef} action={action} noValidate className="grid gap-5">
      {article ? <input type="hidden" name="id" value={article.id} /> : null}
      <div className="grid gap-5 sm:grid-cols-[1fr_2fr]">
        <Champ
          id={ids.code}
          nom="code"
          libelle="Code"
          obligatoire
          erreur={erreur}
          idMessage={ids.msg}
          valeur={v("code", article?.code)}
          maxLength={20}
          placeholder="CHEMISE"
          aide="Court, unique, sans accent."
          className="font-mono uppercase"
        />
        <Champ
          id={ids.nom}
          nom="nom"
          libelle="Nom affiché"
          obligatoire
          erreur={erreur}
          idMessage={ids.msg}
          valeur={v("nom", article?.nom)}
          maxLength={60}
          placeholder="Chemise"
          aide="Ce que les partenaires voient en prenant une commande."
        />
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <Champ
          id={ids.client}
          nom="prixClient"
          libelle="Prix client"
          obligatoire
          erreur={erreur}
          idMessage={ids.msg}
          valeur={v("prixClient", article?.prixClient)}
          inputMode="numeric"
          placeholder="500"
          aide="Payé par le client au partenaire, en francs."
          className="font-mono"
        />
        <Champ
          id={ids.pressing}
          nom="prixPressing"
          libelle="Prix pressing"
          obligatoire
          erreur={erreur}
          idMessage={ids.msg}
          valeur={v("prixPressing", article?.prixPressing)}
          inputMode="numeric"
          placeholder="350"
          aide="Dû au pressing par le partenaire. La différence est la marge du partenaire."
          className="font-mono"
        />
      </div>
      {article ? <p className="text-sm text-encre-2">Les commandes déjà prises gardent leurs prix : seules les nouvelles suivront ce changement.</p> : null}
      <Message id={ids.msg} etat={etat} />
      <button
        type="submit"
        disabled={envoi}
        className="inline-flex min-h-[52px] w-full items-center justify-between rounded-full bg-accent py-1.5 pr-1.5 pl-6 font-semibold text-sur-accent disabled:opacity-60 sm:w-fit sm:gap-6"
      >
        {envoi ? "Enregistrement…" : article ? "Enregistrer l'article" : "Ajouter au catalogue"}
        <span className="grid size-10 place-items-center rounded-full bg-sur-accent/15">
          <Icone nom={article ? "check" : "plus"} />
        </span>
      </button>
    </form>
  );
}
