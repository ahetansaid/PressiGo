"use client";

import { motion, useMotionValueEvent, useReducedMotion, useScroll, useSpring, useTransform, type MotionValue } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { Icone, type NomIcone } from "../icone";

export type EtapeCircuit = { titre: string; texte: string; icone: NomIcone; qui: string };

/** Pastille d'étape : s'allume quand l'article du fil l'atteint. */
function Pastille({ progression, seuil, icone, toutAllume }: { progression: MotionValue<number>; seuil: number; icone: NomIcone; toutAllume: boolean }) {
  const allume = useTransform(progression, [seuil - 0.04, seuil], [0, 1]);
  const echelle = useTransform(allume, [0, 1], [0.6, 1]);
  return (
    <span className="relative grid size-11 shrink-0 place-items-center rounded-full bg-surface text-encre-2 shadow-douce ring-1 ring-trait">
      <Icone nom={icone} />
      <motion.span
        className="absolute inset-0 grid place-items-center rounded-full bg-accent text-sur-accent"
        style={{ opacity: toutAllume ? 1 : allume, scale: toutAllume ? 1 : echelle }}
      >
        <Icone nom={icone} />
      </motion.span>
    </span>
  );
}

/**
 * Le circuit d'une commande, en fil : au défilement, la ligne se remplit et l'étiquette de l'article
 * descend d'étape en étape. Le texte est toujours visible ; sans animation, toutes les étapes sont allumées.
 */
export function Circuit({ etapes }: { etapes: EtapeCircuit[] }) {
  const ref = useRef<HTMLOListElement>(null);
  const reduit = useReducedMotion() ?? false;
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 72%", "end 55%"] });
  const progression = useSpring(scrollYProgress, { stiffness: 140, damping: 26, mass: 0.4 });

  // hauteur du rail, pour déplacer l'étiquette en transform (pas en `top`)
  const [hauteur, setHauteur] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setHauteur(el.querySelector<HTMLElement>("[data-rail]")?.offsetHeight ?? 0));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const y = useTransform(progression, (v) => v * hauteur);

  // étape mise en avant (style seulement : le texte de chaque étape est déjà lisible)
  const [courante, setCourante] = useState(-1);
  useMotionValueEvent(progression, "change", (v) => setCourante(Math.round(v * (etapes.length - 1))));

  return (
    <ol ref={ref} className="relative grid gap-2">
      {/* rail : de la première à la dernière pastille */}
      <span data-rail aria-hidden="true" className="absolute top-[22px] bottom-[22px] left-[21.5px] w-[3px] rounded-full bg-trait">
        <motion.span className="absolute inset-0 origin-top rounded-full bg-accent" style={{ scaleY: reduit ? 1 : progression }} />
      </span>
      {!reduit && hauteur > 0 ? (
        <motion.span aria-hidden="true" className="absolute top-[22px] left-[23px] z-10 -translate-x-1/2 -translate-y-1/2" style={{ y }}>
          <span className="grid size-7 place-items-center rounded-full bg-surface text-accent shadow-fusion ring-2 ring-accent">
            <Icone nom="etiquette" className="size-3.5" />
          </span>
        </motion.span>
      ) : null}

      {etapes.map((e, i) => (
        <li key={e.titre} className="relative grid grid-cols-[44px_1fr] gap-x-5 py-3">
          <Pastille progression={progression} seuil={i / (etapes.length - 1)} icone={e.icone} toutAllume={reduit} />
          <div
            className={`rounded-2xl px-5 py-4 transition-[background-color,box-shadow] duration-500 ease-sortie ${
              courante === i && !reduit ? "bg-surface shadow-douce ring-1 ring-trait" : ""
            }`}
          >
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <h3 className="text-lg font-semibold tracking-tight">
                <span className="mr-2 font-mono text-sm font-normal text-encre-2">{i + 1}.</span>
                {e.titre}
              </h3>
              <span className="text-sm font-medium text-encre-2">{e.qui}</span>
            </div>
            <p className="mt-1 max-w-[52ch] text-encre-2">{e.texte}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}
