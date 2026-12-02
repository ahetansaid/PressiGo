"use client";

import { motion, type Variants } from "motion/react";

const ressort = [0.32, 0.72, 0, 1] as const;

/*
 * Amélioration progressive : on n'anime QUE le déplacement, jamais l'opacité.
 * Sans JavaScript (ou tant qu'il charge sur un réseau lent), le contenu reste lisible.
 */
const variantesBloc: Variants = {
  cache: { y: 28 },
  visible: { y: 0, transition: { duration: 0.9, ease: ressort } },
};

/** Fait apparaître un bloc en douceur la première fois qu'il entre à l'écran. */
export function Apparition({
  children,
  className,
  delai = 0,
  as = "div",
}: {
  children: React.ReactNode;
  className?: string;
  delai?: number;
  as?: "div" | "section" | "li" | "article";
}) {
  const M = motion[as];
  return (
    <M
      className={className}
      initial="cache"
      whileInView="visible"
      viewport={{ once: true, amount: 0.25 }}
      variants={variantesBloc}
      transition={{ delay: delai }}
    >
      {children}
    </M>
  );
}

const variantesListe: Variants = {
  cache: {},
  visible: { transition: { staggerChildren: 0.09, delayChildren: 0.05 } },
};
const variantesElement: Variants = {
  cache: { y: 22 },
  visible: { y: 0, transition: { duration: 0.8, ease: ressort } },
};

/** Liste dont les éléments apparaissent l'un après l'autre. */
export function ListeEchelonnee({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <motion.ol className={className} initial="cache" whileInView="visible" viewport={{ once: true, amount: 0.2 }} variants={variantesListe}>
      {children}
    </motion.ol>
  );
}

export function ElementEchelonne({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <motion.li className={className} variants={variantesElement}>
      {children}
    </motion.li>
  );
}
