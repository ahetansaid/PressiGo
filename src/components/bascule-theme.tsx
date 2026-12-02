"use client";

import { useSyncExternalStore } from "react";
import { Icone } from "./icone";

type Theme = "jour" | "nuit";

/** Le thème vit dans l'attribut data-theme de <html> (posé avant l'affichage par layout.tsx). */
function lire(): Theme {
  return document.documentElement.dataset.theme === "nuit" ? "nuit" : "jour";
}
function abonner(rappel: () => void) {
  const obs = new MutationObserver(rappel);
  obs.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => obs.disconnect();
}

export function BasculeTheme() {
  // côté serveur le thème est inconnu : null jusqu'à l'hydratation
  const theme = useSyncExternalStore<Theme | null>(abonner, lire, () => null);
  const nuit = theme === "nuit";

  function basculer() {
    const suivant: Theme = nuit ? "jour" : "nuit";
    document.documentElement.dataset.theme = suivant;
    try {
      localStorage.setItem("theme", suivant);
    } catch {
      /* stockage indisponible : le choix vaut pour cette visite */
    }
  }

  return (
    <button
      type="button"
      onClick={basculer}
      aria-pressed={nuit}
      aria-label={nuit ? "Passer en mode jour" : "Passer en mode nuit"}
      className="grid size-11 place-items-center rounded-full text-encre-2 transition-colors duration-500 ease-ressort hover:bg-coque hover:text-encre"
    >
      <Icone nom={nuit ? "soleil" : "lune"} />
    </button>
  );
}
