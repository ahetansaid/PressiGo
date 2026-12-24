"use client";

import { useSearchParams } from "next/navigation";
import { Icone } from "../icone";

/** Confirmation après le changement de mot de passe (?mot-de-passe=change). */
export function BandeauMotDePasse() {
  const change = useSearchParams().get("mot-de-passe") === "change";
  return (
    <div role="status" className="empty:hidden">
      {change ? (
        <p className="mb-6 flex items-start gap-2 rounded-2xl bg-ok-fond px-4 py-3 text-ok">
          <Icone nom="check" className="mt-0.5 size-5 shrink-0" />
          <span>Votre mot de passe est enregistré. Vos autres appareils ont été déconnectés.</span>
        </p>
      ) : null}
    </div>
  );
}
