"use client";

import { useActionState } from "react";
import { toutMarquerLu, type EtatLecture } from "@/lib/actions/notifications";
import { Icone } from "../icone";

export function BoutonToutLire() {
  const [etat, action, envoi] = useActionState<EtatLecture, FormData>(toutMarquerLu, null);
  return (
    <form action={action} className="grid justify-items-end gap-2">
      <button
        type="submit"
        disabled={envoi}
        className="inline-flex min-h-12 items-center gap-2 rounded-full px-5 font-medium ring-1 ring-trait hover:bg-coque disabled:opacity-60"
      >
        <Icone nom="check" />
        {envoi ? "Mise à jour…" : "Tout marquer comme lu"}
      </button>
      <p role={etat && !etat.ok ? "alert" : "status"} className="text-sm text-encre-2 empty:hidden">
        {etat?.message}
      </p>
    </form>
  );
}
