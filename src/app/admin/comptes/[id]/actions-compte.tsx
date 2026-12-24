"use client";

import { useActionState, useEffect, useId, useRef, useState } from "react";
import { activerCompte, enregistrerCompte, nouveauMotDePasse, type EtatCompte } from "../../actions";
import { Champ, Message, PanneauMotDePasse } from "@/components/admin/champs";
import { Icone } from "@/components/icone";

type Initial = { id: string; nom: string; telephone: string; zone: string | null; partenaire: boolean };

export function FormulaireModification({ c }: { c: Initial }) {
  const [etat, action, envoi] = useActionState<EtatCompte, FormData>(enregistrerCompte, null);
  const ids = { nom: useId(), tel: useId(), zone: useId(), msg: useId() };
  const formRef = useRef<HTMLFormElement>(null);
  const erreur = etat && !etat.ok ? etat : null;

  useEffect(() => {
    if (!erreur?.champ) return;
    const champ = formRef.current?.elements.namedItem(erreur.champ);
    if (champ instanceof HTMLInputElement) champ.focus();
  }, [erreur]);

  return (
    <form ref={formRef} action={action} noValidate className="grid gap-5">
      <input type="hidden" name="id" value={c.id} />
      <div className="grid gap-5 sm:grid-cols-2">
        <Champ id={ids.nom} nom="nom" libelle="Nom et prénom" obligatoire erreur={erreur} idMessage={ids.msg} valeur={erreur?.valeurs.nom ?? c.nom} maxLength={80} />
        <Champ
          id={ids.tel}
          nom="telephone"
          libelle="Téléphone"
          obligatoire
          erreur={erreur}
          idMessage={ids.msg}
          valeur={erreur?.valeurs.telephone ?? c.telephone}
          type="tel"
          inputMode="tel"
          aide="Identifiant de connexion : prévenez la personne si vous le changez."
        />
      </div>
      {c.partenaire ? (
        <Champ id={ids.zone} nom="zone" libelle="Zone de prospection" erreur={erreur} idMessage={ids.msg} valeur={erreur?.valeurs.zone ?? c.zone ?? ""} maxLength={60} className="sm:max-w-sm" />
      ) : null}
      <Message id={ids.msg} etat={etat} />
      <button type="submit" disabled={envoi} className="inline-flex min-h-12 w-fit items-center gap-2 rounded-full bg-accent px-5 font-semibold text-sur-accent disabled:opacity-60">
        <Icone nom="check" />
        {envoi ? "Enregistrement…" : "Enregistrer les modifications"}
      </button>
    </form>
  );
}

/** Suspendre (avec confirmation) ou réactiver. */
export function Activation({ id, nom, actif }: { id: string; nom: string; actif: boolean }) {
  const [etat, action, envoi] = useActionState<EtatCompte, FormData>(activerCompte, null);
  const [confirmer, setConfirmer] = useState(false);
  const msg = useId();
  const premier = nom.split(" ")[0];
  const valider = useRef<HTMLButtonElement>(null);
  // le bouton « Suspendre » disparaît : le focus passe à la confirmation, pas au début de page
  useEffect(() => {
    if (confirmer) valider.current?.focus();
  }, [confirmer]);

  if (actif && !confirmer) {
    return (
      <div className="grid gap-3">
        <button
          type="button"
          onClick={() => setConfirmer(true)}
          className="inline-flex min-h-12 w-fit items-center gap-2 rounded-full px-5 font-medium text-alerte ring-1 ring-trait hover:bg-alerte-fond"
        >
          <Icone nom="moins" /> Suspendre le compte
        </button>
        <Message id={msg} etat={etat} />
      </div>
    );
  }
  return (
    <form action={action} className="grid gap-3">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="actif" value={actif ? "0" : "1"} />
      {actif ? (
        <p className="rounded-2xl bg-alerte-fond px-4 py-3 text-alerte">
          {premier} ne pourra plus se connecter, et ses sessions ouvertes seront fermées tout de suite. Son historique est conservé.
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <button
          type="submit"
          ref={valider}
          disabled={envoi}
          className={`inline-flex min-h-12 items-center gap-2 rounded-full px-5 font-semibold disabled:opacity-60 ${actif ? "bg-alerte text-surface" : "bg-ok text-surface"}`}
        >
          <Icone nom={actif ? "moins" : "check"} />
          {envoi ? "Enregistrement…" : actif ? `Oui, suspendre ${premier}` : "Réactiver le compte"}
        </button>
        {actif ? (
          <button type="button" onClick={() => setConfirmer(false)} className="inline-flex min-h-12 items-center rounded-full px-5 font-medium ring-1 ring-trait hover:bg-coque">
            Annuler
          </button>
        ) : null}
      </div>
      <Message id={msg} etat={etat} />
    </form>
  );
}

/** Nouveau mot de passe provisoire, affiché une fois. */
export function Reinitialisation({ id, nom }: { id: string; nom: string }) {
  const [etat, action, envoi] = useActionState<EtatCompte, FormData>(nouveauMotDePasse, null);
  const msg = useId();
  return (
    <form action={action} className="grid gap-3">
      <input type="hidden" name="id" value={id} />
      {etat?.ok && etat.motDePasse ? <PanneauMotDePasse nom={nom} motDePasse={etat.motDePasse} /> : null}
      <Message id={msg} etat={etat} />
      <button type="submit" disabled={envoi} className="inline-flex min-h-12 w-fit items-center gap-2 rounded-full px-5 font-medium ring-1 ring-trait hover:bg-coque disabled:opacity-60">
        <Icone nom="bouclier" />
        {envoi ? "Génération…" : etat?.ok ? "Générer un autre mot de passe" : "Générer un mot de passe provisoire"}
      </button>
    </form>
  );
}
