"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import { Icone } from "../icone";

export function BoutonDeconnexion() {
  const router = useRouter();
  const [envoi, setEnvoi] = useState(false);
  return (
    <button
      type="button"
      disabled={envoi}
      onClick={async () => {
        setEnvoi(true);
        await authClient.signOut();
        router.replace("/connexion");
      }}
      className="inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-full px-3 sm:px-4 text-[0.9375rem] font-medium text-encre-2 ring-1 ring-trait transition-colors duration-500 ease-ressort hover:bg-coque hover:text-encre disabled:opacity-60"
    >
      <Icone nom="sortie" className="size-[18px]" />
      {/* sur téléphone, l'icône seule : le texte reste le nom accessible du bouton */}
      <span className="sr-only sm:not-sr-only">{envoi ? "Déconnexion…" : "Se déconnecter"}</span>
    </button>
  );
}
