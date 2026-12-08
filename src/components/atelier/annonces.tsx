"use client";

import { createContext, use, useState } from "react";
import { Icone } from "../icone";

type Annonce = { ok: boolean; message: string } | null;
const Contexte = createContext<(a: Annonce) => void>(() => {});

/**
 * Zone de message unique en haut d'un écran de l'atelier. Une carte du tableau change de
 * colonne quand on la valide : son message ne peut pas rester dans la carte, il s'affiche ici
 * (role="status" : annoncé par les lecteurs d'écran, sans voler le focus).
 */
export function AnnoncesAtelier({ children }: { children: React.ReactNode }) {
  const [annonce, setAnnonce] = useState<Annonce>(null);
  return (
    <Contexte value={setAnnonce}>
      <div role="status" aria-live="polite" className="empty:hidden">
        {annonce ? (
          <p className={`mb-5 flex items-start gap-2 rounded-2xl px-4 py-3 ${annonce.ok ? "bg-ok-fond text-ok" : "bg-alerte-fond text-alerte"}`}>
            <Icone nom={annonce.ok ? "check" : "alerte"} className="mt-0.5 size-5" />
            <span className="flex-1">{annonce.message}</span>
            <button type="button" onClick={() => setAnnonce(null)} className="-my-2 -mr-2 grid size-11 place-items-center rounded-full hover:bg-surface/60" aria-label="Fermer le message">
              <Icone nom="moins" className="size-4" />
            </button>
          </p>
        ) : null}
      </div>
      {children}
    </Contexte>
  );
}

export function useAnnonce() {
  return use(Contexte);
}
