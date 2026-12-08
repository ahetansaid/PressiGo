"use client";

import { useActionState } from "react";
import { validerEtape, type EtatAction } from "@/app/atelier/actions";
import type { Etape } from "@/domain/commande/machine";
import { Icone } from "../icone";
import { LIBELLE_ETAPE } from "../partenaire/etat-commande";
import { useAnnonce } from "./annonces";

/**
 * Valide l'étape en cours. L'étape est envoyée pour que le serveur refuse une validation
 * faite sur un écran périmé (quelqu'un a déjà validé entre-temps) au lieu de sauter une étape.
 */
export function BoutonValider({ commandeId, numero, etape, plein = false }: { commandeId: string; numero: string; etape: Etape; plein?: boolean }) {
  const annoncer = useAnnonce();
  // annonce faite dans l'action, par la zone de message qui reste montée : la carte, elle,
  // change de colonne (donc d'instance) dès que la validation réussit
  const [, action, envoi] = useActionState<EtatAction, FormData>(async (precedent, fd) => {
    const r = await validerEtape(precedent, fd);
    if (r) annoncer({ ok: r.ok, message: `${numero} : ${r.message}` });
    return r;
  }, null);

  const libelle = `${LIBELLE_ETAPE[etape]} terminé`;
  return (
    <form action={action}>
      <input type="hidden" name="commandeId" value={commandeId} />
      <input type="hidden" name="etape" value={etape} />
      <button
        type="submit"
        disabled={envoi}
        aria-label={plein ? undefined : `Valider : ${libelle.toLowerCase()} pour ${numero}`}
        className={
          plein
            ? "inline-flex min-h-[52px] w-full items-center justify-between rounded-full bg-accent py-1.5 pr-1.5 pl-6 font-semibold text-sur-accent disabled:opacity-60"
            : "inline-flex min-h-11 items-center gap-2 rounded-full bg-accent px-4 text-sm font-semibold text-sur-accent disabled:opacity-60"
        }
      >
        {envoi ? "Validation…" : plein ? `Valider : ${libelle.toLowerCase()}` : "Valider"}
        {plein ? (
          <span className="grid size-10 place-items-center rounded-full bg-sur-accent/15">
            <Icone nom="check" />
          </span>
        ) : (
          <Icone nom="check" className="size-4" />
        )}
      </button>
    </form>
  );
}
