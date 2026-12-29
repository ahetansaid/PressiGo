"use client";

import Image from "next/image";
import { motion, useMotionValue, useReducedMotion, useSpring, useTransform } from "motion/react";
import { useEffect, useState } from "react";
import { Icone } from "../icone";
import { Bulles, EtiquetteSuivi } from "../illustrations";
import photo from "../../../public/images/accueil-portant-pastel.jpg";

const sortie = [0.16, 1, 0.3, 1] as const;

const ETAPES = [
  { lib: "Reçue et vérifiée", heure: "08:40", fait: true },
  { lib: "Lavage", heure: "11:05", fait: true },
  { lib: "Repassage en cours", heure: "14:15", fait: false },
] as const;

/** Une couche de la scène, posée à la profondeur `z` (px), qui arrive du fond à son tour. */
function Couche({
  z,
  ordre,
  flotte = 0,
  className,
  children,
}: {
  z: number;
  ordre: number;
  flotte?: number;
  className: string;
  children: React.ReactNode;
}) {
  return (
    <motion.div
      className={`absolute ${className}`}
      style={{ transformStyle: "preserve-3d" }}
      initial={{ z: z - 160, y: 24 }}
      animate={{ z, y: flotte ? [0, -flotte, 0] : 0 }}
      transition={{
        z: { duration: 0.9, delay: 0.1 + ordre * 0.08, ease: sortie },
        y: flotte ? { duration: 7 + ordre, delay: 1.2, repeat: Infinity, ease: "easeInOut" } : { duration: 0.9, delay: 0.1 + ordre * 0.08, ease: sortie },
      }}
    >
      {children}
    </motion.div>
  );
}

/**
 * Scène 3D légère (CSS + SVG, aucune librairie 3D) : photo d'un portant aux tons pastel, étiquette,
 * bulles et deux cartes de l'application, posées à des profondeurs différentes. Elle s'incline
 * doucement sous la souris.
 * Exemples illustratifs, pas de vraies données ; décoratif pour les lecteurs d'écran.
 */
export function VisuelHero() {
  const reduit = useReducedMotion();
  const [souris, setSouris] = useState(false);
  useEffect(() => {
    const mq = matchMedia("(hover: hover) and (pointer: fine)");
    const maj = () => setSouris(mq.matches);
    maj();
    mq.addEventListener("change", maj);
    return () => mq.removeEventListener("change", maj);
  }, []);
  const inclinable = souris && !reduit;

  const px = useMotionValue(0);
  const py = useMotionValue(0);
  const ressort = { stiffness: 90, damping: 18, mass: 0.6 };
  const rotateY = useSpring(useTransform(px, [-0.5, 0.5], [-9, 9]), ressort);
  const rotateX = useSpring(useTransform(py, [-0.5, 0.5], [7, -7]), ressort);

  return (
    <div
      aria-hidden="true"
      className="relative mx-auto aspect-square w-full max-w-[32rem] [perspective:1400px]"
      onPointerMove={(e) => {
        if (!inclinable) return;
        const r = e.currentTarget.getBoundingClientRect();
        px.set((e.clientX - r.left) / r.width - 0.5);
        py.set((e.clientY - r.top) / r.height - 0.5);
      }}
      onPointerLeave={() => {
        px.set(0);
        py.set(0);
      }}
    >
      <motion.div className="relative size-full" style={{ rotateX, rotateY, transformStyle: "preserve-3d" }}>
        {/* photo au fond de la scène */}
        <Couche z={0} ordre={0} className="top-0 right-[6%] bottom-[10%] left-[14%]">
          <div className="coque size-full">
            <div className="coeur relative size-full overflow-hidden">
              <Image src={photo} alt="" priority placeholder="blur" sizes="(min-width: 1024px) 26rem, 80vw" className="object-cover object-[50%_85%]" fill />
            </div>
          </div>
        </Couche>

        <Couche z={80} ordre={3} flotte={4} className="top-[4%] left-[4%] w-[17%]">
          <EtiquetteSuivi className="w-full -rotate-12 drop-shadow-[0_12px_16px_rgb(40_40_80/0.14)]" />
        </Couche>

        <Couche z={60} ordre={4} flotte={8} className="top-[30%] right-[4%] w-[16%]">
          <Bulles className="w-full" />
        </Couche>

        {/* carte « suivi » */}
        <Couche z={120} ordre={5} className="bottom-[2%] left-0 w-[min(70%,280px)]">
          <div className="rounded-[1.25rem] bg-surface p-4 shadow-fusion ring-1 ring-trait">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-sm">CMD-0142</span>
              <span className="rounded-full bg-accent-doux px-2 py-0.5 text-xs font-medium text-accent">Étape 4 sur 5</span>
            </div>
            <ol className="mt-3 grid gap-2">
              {ETAPES.map((e) => (
                <li key={e.lib} className="flex items-center gap-2.5 text-sm">
                  <span className={`grid size-6 place-items-center rounded-full ${e.fait ? "bg-accent-doux text-accent" : "bg-accent text-sur-accent ring-4 ring-accent-doux"}`}>
                    <Icone nom={e.fait ? "check" : "fer"} className="size-3.5" />
                  </span>
                  <span className={`flex-1 ${e.fait ? "" : "font-semibold"}`}>{e.lib}</span>
                  <span className="font-mono text-xs text-encre-2">{e.heure}</span>
                </li>
              ))}
            </ol>
          </div>
        </Couche>

        {/* pastille « prête » */}
        <Couche z={150} ordre={6} flotte={5} className="top-[16%] right-0">
          <div className="flex items-center gap-3 rounded-full bg-surface py-2 pr-4 pl-2 shadow-fusion ring-1 ring-trait">
            <span className="grid size-9 place-items-center rounded-full bg-ok-fond text-ok">
              <Icone nom="check" />
            </span>
            <span className="text-sm leading-tight">
              <b className="block font-semibold">Commande prête</b>
              <span className="text-encre-2">Rodrigue est prévenu</span>
            </span>
          </div>
        </Couche>
      </motion.div>
    </div>
  );
}
