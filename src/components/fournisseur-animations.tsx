"use client";

import { MotionConfig } from "motion/react";

/**
 * Politique d'animation de toute l'application : si l'appareil demande moins d'animations,
 * Motion coupe les déplacements (seuls les fondus restent).
 */
export function FournisseurAnimations({ children }: { children: React.ReactNode }) {
  return (
    <MotionConfig reducedMotion="user" transition={{ type: "spring", stiffness: 120, damping: 22, mass: 0.9 }}>
      {children}
    </MotionConfig>
  );
}
