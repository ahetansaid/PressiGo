"use client";

import { useActionState, useEffect, useId, useRef, useState } from "react";
import { nouveauCompte, type EtatCompte } from "../actions";
import { Champ, Message, PanneauMotDePasse } from "@/components/admin/champs";
import { Icone } from "@/components/icone";
import { DESCRIPTION_ROLE, ROLES_COMPTE } from "@/domain/admin";
import type { Role } from "@/domain/commande/machine";
import { LIBELLE_ROLE } from "@/domain/roles";

/** Création d'un compte : le mot de passe provisoire s'affiche une fois, après succès. */
export function FormulaireCompte() {
  const [etat, action, envoi] = useActionState<EtatCompte, FormData>(nouveauCompte, null);
  const ids = { nom: useId(), tel: useId(), zone: useId(), msg: useId() };
  const formRef = useRef<HTMLFormElement>(null);
  const erreur = etat && !etat.ok ? etat : null;
  const [role, setRole] = useState<Role>("partenaire");

  useEffect(() => {
    if (!etat) return;
    if (etat.ok) {
      formRef.current?.reset();
      return;
    }
    const champ = etat.champ ? formRef.current?.elements.namedItem(etat.champ) : null;
    if (champ instanceof HTMLInputElement) champ.focus();
    else if (champ instanceof RadioNodeList) (champ[0] as HTMLInputElement | undefined)?.focus();
  }, [etat]);

  return (
    <div className="grid gap-5">
      {etat?.ok && etat.motDePasse && etat.nom ? <PanneauMotDePasse nom={etat.nom} motDePasse={etat.motDePasse} /> : null}
      <form ref={formRef} action={action} onReset={() => setRole("partenaire")} noValidate className="grid gap-5">
        <div className="grid gap-5 sm:grid-cols-2">
          <Champ id={ids.nom} nom="nom" libelle="Nom et prénom" obligatoire erreur={erreur} idMessage={ids.msg} valeur={erreur?.valeurs.nom} maxLength={80} autoComplete="off" />
          <Champ
            id={ids.tel}
            nom="telephone"
            libelle="Téléphone"
            obligatoire
            erreur={erreur}
            idMessage={ids.msg}
            valeur={erreur?.valeurs.telephone}
            type="tel"
            inputMode="tel"
            placeholder="01 97 45 12 30"
            aide="Il sert d'identifiant de connexion."
          />
        </div>

        <fieldset className="grid gap-2" aria-invalid={erreur?.champ === "role" ? true : undefined} aria-describedby={erreur?.champ === "role" ? ids.msg : undefined}>
          <legend className="mb-1.5 font-medium">
            Profil <span className="text-sm font-normal text-encre-2">(obligatoire, ne pourra plus changer)</span>
          </legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {ROLES_COMPTE.map((r) => (
              <label
                key={r}
                className="flex cursor-pointer items-start gap-3 rounded-2xl bg-surface p-4 ring-1 ring-trait has-[:checked]:bg-accent-doux has-[:checked]:ring-2 has-[:checked]:ring-accent has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent"
              >
                <input
                  type="radio"
                  name="role"
                  value={r}
                  defaultChecked={(erreur?.valeurs.role || "partenaire") === r}
                  key={`${r}-${erreur?.valeurs.role ?? ""}`}
                  onChange={() => setRole(r)}
                  className="mt-1 size-5 shrink-0 accent-[var(--accent)]"
                />
                <span className="grid gap-0.5">
                  <span className="font-medium">{LIBELLE_ROLE[r]}</span>
                  <span className="text-sm text-encre-2">{DESCRIPTION_ROLE[r]}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        {role === "partenaire" ? (
          <Champ
            id={ids.zone}
            nom="zone"
            libelle="Zone de prospection"
            erreur={erreur}
            idMessage={ids.msg}
            valeur={erreur?.valeurs.zone}
            maxLength={60}
            placeholder="Akpakpa"
            className="sm:max-w-sm"
          />
        ) : null}

        <Message id={ids.msg} etat={etat} />

        <button
          type="submit"
          disabled={envoi}
          className="inline-flex min-h-[52px] w-full items-center justify-between rounded-full bg-accent py-1.5 pr-1.5 pl-6 font-semibold text-sur-accent disabled:opacity-60 sm:w-fit sm:gap-6"
        >
          {envoi ? "Création…" : "Créer le compte"}
          <span className="grid size-10 place-items-center rounded-full bg-sur-accent/15">
            <Icone nom="plus" />
          </span>
        </button>
      </form>
    </div>
  );
}
