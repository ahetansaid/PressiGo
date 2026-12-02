"use client";

import Image from "next/image";
import { motion } from "motion/react";
import { Icone } from "../icone";
import photo from "../../../public/images/accueil-chemises-cintres.jpg";

const ressort = [0.32, 0.72, 0, 1] as const;

const ETAPES = [
  { lib: "Reçue et vérifiée", heure: "08:40", fait: true },
  { lib: "Lavage", heure: "11:05", fait: true },
  { lib: "Repassage en cours", heure: "09:15", fait: false },
] as const;

/**
 * Photo en double contour + deux cartes de l'application qui flottent devant (exemples, pas de vraies données).
 * Les cartes sont décoratives pour les lecteurs d'écran : le texte de la section dit déjà la même chose.
 */
export function VisuelHero() {
  return (
    <div className="relative mx-auto w-full max-w-xl lg:max-w-none">
      <motion.div
        className="coque"
        initial={{ y: 32, scale: 0.98 }}
        animate={{ y: 0, scale: 1 }}
        transition={{ duration: 1.1, ease: ressort }}
      >
        <div className="coeur overflow-hidden">
          <Image
            src={photo}
            alt="Chemises aux couleurs douces alignées sur des cintres, prêtes à être remises."
            priority
            placeholder="blur"
            sizes="(min-width: 1024px) 50vw, 100vw"
            className="aspect-[4/3] h-auto w-full object-cover"
          />
        </div>
      </motion.div>

      {/* carte « suivi » */}
      <motion.div
        aria-hidden="true"
        className="absolute -bottom-10 -left-2 w-[min(78%,300px)] rounded-[1.4rem] bg-surface p-4 shadow-fusion ring-1 ring-trait sm:-left-8"
        initial={{ opacity: 0, y: 40, rotate: -3 }}
        animate={{ opacity: 1, y: 0, rotate: -2 }}
        transition={{ duration: 1, delay: 0.35, ease: ressort }}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-sm">CMD-0142</span>
          <span className="inline-flex items-center gap-1 rounded-full bg-accent-doux px-2 py-0.5 text-xs font-medium text-accent">
            Étape 4 sur 5
          </span>
        </div>
        <ol className="mt-3 grid gap-2">
          {ETAPES.map((e) => (
            <li key={e.lib} className="flex items-center gap-2.5 text-sm">
              <span
                className={`grid size-6 place-items-center rounded-full ${e.fait ? "bg-accent-doux text-accent" : "bg-accent text-sur-accent ring-4 ring-accent-doux"}`}
              >
                <Icone nom={e.fait ? "check" : "fer"} className="size-3.5" />
              </span>
              <span className={`flex-1 ${e.fait ? "" : "font-semibold"}`}>{e.lib}</span>
              <span className="font-mono text-xs text-encre-2">{e.heure}</span>
            </li>
          ))}
        </ol>
      </motion.div>

      {/* carte « prête » qui flotte doucement */}
      <motion.div
        aria-hidden="true"
        className="absolute -top-6 -right-2 flex items-center gap-3 rounded-full bg-surface py-2 pr-4 pl-2 shadow-fusion ring-1 ring-trait sm:-right-6"
        initial={{ opacity: 0, y: -24 }}
        animate={{ opacity: 1, y: [0, -6, 0] }}
        transition={{ opacity: { duration: 0.8, delay: 0.6 }, y: { duration: 6, delay: 1.4, repeat: Infinity, ease: "easeInOut" } }}
      >
        <span className="grid size-9 place-items-center rounded-full bg-ok-fond text-ok">
          <Icone nom="check" />
        </span>
        <span className="text-sm leading-tight">
          <b className="block font-semibold">Commande prête</b>
          <span className="text-encre-2">Rodrigue est prévenu</span>
        </span>
      </motion.div>
    </div>
  );
}
