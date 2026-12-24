"use client";

import { useActionState, useId } from "react";
import { activerArticle, type EtatArticle } from "../../actions";
import { Message } from "@/components/admin/champs";
import { Icone } from "@/components/icone";

export function ActivationArticle({ id, nom, actif }: { id: string; nom: string; actif: boolean }) {
  const [etat, action, envoi] = useActionState<EtatArticle, FormData>(activerArticle, null);
  const msg = useId();
  return (
    <form action={action} className="grid gap-3">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="actif" value={actif ? "0" : "1"} />
      <button
        type="submit"
        disabled={envoi}
        aria-label={`${actif ? "Retirer du catalogue" : "Remettre au catalogue"} : ${nom}`}
        className={`inline-flex min-h-12 w-fit items-center gap-2 rounded-full px-5 font-medium ring-1 ring-trait disabled:opacity-60 ${actif ? "text-alerte hover:bg-alerte-fond" : "hover:bg-coque"}`}
      >
        <Icone nom={actif ? "moins" : "plus"} />
        {envoi ? "Enregistrement…" : actif ? "Retirer du catalogue" : "Remettre au catalogue"}
      </button>
      <Message id={msg} etat={etat} />
    </form>
  );
}
