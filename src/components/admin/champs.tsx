"use client";

import { useState, type ReactNode } from "react";
import { Icone } from "../icone";
import { CLASSE_CHAMP } from "../partenaire/formulaire-client";

type Erreur = { champ?: string } | null | undefined;

/**
 * Champ libellé, avec mention « obligatoire » en texte, aide et erreur reliées par
 * aria-describedby. `valeur` : valeur conservée après une erreur (clé = remontage du champ).
 */
export function Champ({
  id,
  nom,
  libelle,
  aide,
  obligatoire = false,
  erreur,
  idMessage,
  valeur,
  type = "text",
  inputMode,
  autoComplete = "off",
  maxLength,
  placeholder,
  className = "",
}: {
  id: string;
  nom: string;
  libelle: string;
  aide?: ReactNode;
  obligatoire?: boolean;
  erreur: Erreur;
  idMessage: string;
  valeur?: string;
  type?: string;
  inputMode?: "numeric" | "tel" | "text";
  autoComplete?: string;
  maxLength?: number;
  placeholder?: string;
  className?: string;
}) {
  const fautif = erreur?.champ === nom;
  const idAide = `${id}-aide`;
  const decrit = [aide ? idAide : null, fautif ? idMessage : null].filter(Boolean).join(" ") || undefined;
  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className="font-medium">
        {libelle} {obligatoire ? <span className="text-sm font-normal text-encre-2">(obligatoire)</span> : <span className="text-sm font-normal text-encre-2">(facultatif)</span>}
      </label>
      <input
        id={id}
        name={nom}
        type={type}
        inputMode={inputMode}
        autoComplete={autoComplete}
        maxLength={maxLength}
        placeholder={placeholder}
        defaultValue={valeur}
        key={`${nom}-${valeur ?? ""}`}
        aria-invalid={fautif ? true : undefined}
        aria-describedby={decrit}
        className={`${CLASSE_CHAMP} ${className}`}
      />
      {aide ? (
        <p id={idAide} className="text-sm text-encre-2">
          {aide}
        </p>
      ) : null}
    </div>
  );
}

/** Message d'état : alerte (erreur) ou statut (succès), icône + texte. */
export function Message({ id, etat }: { id: string; etat: { ok: boolean; message: string } | null }) {
  const erreur = etat && !etat.ok;
  return (
    <div id={id} role={erreur ? "alert" : "status"} aria-live={erreur ? "assertive" : "polite"} className="empty:hidden">
      {etat ? (
        <p className={`flex items-start gap-2 rounded-2xl px-4 py-3 ${etat.ok ? "bg-ok-fond text-ok" : "bg-alerte-fond text-alerte"}`}>
          <Icone nom={etat.ok ? "check" : "alerte"} className="mt-0.5 size-5 shrink-0" />
          <span>{etat.message}</span>
        </p>
      ) : null}
    </div>
  );
}

/**
 * Mot de passe provisoire, montré une seule fois : il n'est stocké nulle part en clair.
 * L'administrateur le transmet de vive voix ou par message ; la personne devra le changer.
 */
export function PanneauMotDePasse({ nom, motDePasse }: { nom: string; motDePasse: string }) {
  const [copie, setCopie] = useState<"" | "ok" | "echec">("");
  return (
    <div className="grid gap-3 rounded-2xl bg-accent-doux p-4 ring-2 ring-accent">
      <p className="font-semibold">Mot de passe provisoire de {nom}</p>
      <p className="font-mono text-2xl tracking-wider break-all select-all" aria-label={`Mot de passe : ${motDePasse.split("").join(" ")}`}>
        {motDePasse}
      </p>
      <p className="text-sm">
        Notez-le maintenant : il ne sera plus affiché. Transmettez-le à {nom.split(" ")[0]} avec son numéro de téléphone ; un nouveau mot de passe lui sera
        demandé à la première connexion.
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(motDePasse);
              setCopie("ok");
            } catch {
              setCopie("echec");
            }
          }}
          className="inline-flex min-h-11 items-center gap-2 rounded-full bg-surface px-4 font-medium ring-1 ring-trait hover:bg-coque"
        >
          <Icone nom="check" className="size-4" />
          Copier le mot de passe
        </button>
        <span role="status" className="text-sm">
          {copie === "ok" ? "Copié." : copie === "echec" ? "Copie impossible : recopiez-le à la main." : ""}
        </span>
      </div>
    </div>
  );
}
