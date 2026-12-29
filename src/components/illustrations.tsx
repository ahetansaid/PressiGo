import { useId } from "react";

/*
 * Illustrations PressiGo : objets du linge dessinés en formes nettes (pas de croquis), teintés par
 * les jetons de couleur, donc justes en thème jour comme nuit. Toujours décoratives (aria-hidden) :
 * le texte voisin porte l'information.
 */

type Props = { className?: string };

const Stop = ({ offset, couleur, opacite = 1 }: { offset: string; couleur: string; opacite?: number }) => (
  <stop offset={offset} style={{ stopColor: couleur, stopOpacity: opacite }} />
);

/** Chemise sur cintre. */
export function ChemiseCintre({ className }: Props) {
  const id = useId();
  return (
    <svg viewBox="0 0 200 220" className={className} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`${id}-tissu`} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" couleur="var(--ciel)" />
          <Stop offset="1" couleur="var(--lavande)" />
        </linearGradient>
        <linearGradient id={`${id}-ombre`} x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0.5" couleur="var(--encre)" opacite={0} />
          <Stop offset="1" couleur="var(--encre)" opacite={0.07} />
        </linearGradient>
      </defs>
      {/* cintre */}
      <path d="M100 40v-6a9 9 0 1 0-9-9" fill="none" stroke="var(--encre-2)" strokeWidth="3.5" strokeLinecap="round" />
      <path d="M100 40 44 70M100 40l56 30" fill="none" stroke="var(--encre-2)" strokeWidth="3.5" strokeLinecap="round" />
      {/* chemise */}
      <path
        d="M100 54 64 61 32 84l-9 46 22 4 8-32 2 98q45 9 90 0l2-98 8 32 22-4-9-46-32-23z"
        fill={`url(#${id}-tissu)`}
        stroke="var(--trait)"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path d="M100 54 64 61 32 84l-9 46 22 4 8-32 2 98q45 9 90 0l2-98 8 32 22-4-9-46-32-23z" fill={`url(#${id}-ombre)`} />
      {/* col */}
      <path d="M84 57 100 82 92 56zM116 57 100 82 108 56z" fill="var(--surface)" stroke="var(--trait)" strokeWidth="1.5" strokeLinejoin="round" />
      {/* patte et boutons */}
      <path d="M100 82v121" stroke="var(--encre)" strokeOpacity="0.1" strokeWidth="2" />
      {[104, 128, 152, 176].map((y) => (
        <circle key={y} cx="100" cy={y} r="3" fill="var(--surface)" stroke="var(--encre)" strokeOpacity="0.15" />
      ))}
      {/* poche */}
      <rect x="114" y="104" width="22" height="20" rx="4" fill="none" stroke="var(--encre)" strokeOpacity="0.1" strokeWidth="2" />
    </svg>
  );
}

/** Pile de linge plié, trois teintes. */
export function PileLinge({ className }: Props) {
  const couches = [
    { y: 108, x: 14, w: 172, teinte: "var(--lavande)" },
    { y: 74, x: 22, w: 156, teinte: "var(--menthe)" },
    { y: 40, x: 30, w: 140, teinte: "var(--peche)" },
  ];
  return (
    <svg viewBox="0 0 200 160" className={className} aria-hidden="true" focusable="false">
      <ellipse cx="100" cy="150" rx="88" ry="7" fill="var(--encre)" opacity="0.06" />
      {couches.map((c) => (
        <g key={c.y}>
          <rect x={c.x} y={c.y} width={c.w} height="36" rx="11" fill={c.teinte} stroke="var(--trait)" strokeWidth="1.5" />
          {/* pli du dessus : bande plus claire */}
          <rect x={c.x + 6} y={c.y + 4} width={c.w - 12} height="9" rx="4.5" fill="var(--surface)" opacity="0.55" />
          {/* bord replié */}
          <path d={`M${c.x + c.w - 26} ${c.y + 1}v34`} stroke="var(--encre)" strokeOpacity="0.08" strokeWidth="2" />
        </g>
      ))}
      {/* étiquette accrochée à la pile */}
      <rect x="40" y="18" width="34" height="20" rx="5" fill="var(--surface)" stroke="var(--trait)" strokeWidth="1.5" />
      <circle cx="48" cy="28" r="3" fill="var(--accent)" />
      <rect x="55" y="25" width="13" height="2.5" rx="1.25" fill="var(--encre)" opacity="0.2" />
      <rect x="55" y="30" width="9" height="2.5" rx="1.25" fill="var(--encre)" opacity="0.12" />
      <path d="M57 38q2 4 4 4" fill="none" stroke="var(--encre-2)" strokeOpacity="0.5" strokeWidth="1.5" />
    </svg>
  );
}

/** Hublot de machine avec eau et bulles. */
export function Hublot({ className }: Props) {
  const id = useId();
  return (
    <svg viewBox="0 0 200 200" className={className} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`${id}-eau`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" couleur="var(--accent)" opacite={0.28} />
          <Stop offset="1" couleur="var(--accent)" opacite={0.5} />
        </linearGradient>
        <clipPath id={`${id}-vitre`}>
          <circle cx="100" cy="100" r="56" />
        </clipPath>
      </defs>
      <circle cx="100" cy="100" r="84" fill="var(--surface)" stroke="var(--trait)" strokeWidth="2" />
      <circle cx="100" cy="100" r="68" fill="none" stroke="var(--encre)" strokeOpacity="0.06" strokeWidth="10" />
      <g clipPath={`url(#${id}-vitre)`}>
        <rect x="40" y="40" width="120" height="120" fill="var(--ciel)" />
        <path d="M40 112q15-10 30 0t30 0 30 0 30 0V160H40z" fill={`url(#${id}-eau)`} />
        <path d="M40 124q15-8 30 0t30 0 30 0 30 0V160H40z" fill="var(--accent)" opacity="0.18" />
      </g>
      {[
        [82, 96, 6],
        [112, 84, 4],
        [120, 104, 3],
      ].map(([cx, cy, r]) => (
        <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={r} fill="var(--surface)" opacity="0.85" />
      ))}
      {/* reflet de la vitre */}
      <path d="M64 78a44 44 0 0 1 26-22" fill="none" stroke="var(--surface)" strokeOpacity="0.9" strokeWidth="5" strokeLinecap="round" />
    </svg>
  );
}

/** Étiquette de suivi avec cordon. */
export function EtiquetteSuivi({ className }: Props) {
  return (
    <svg viewBox="0 0 120 160" className={className} aria-hidden="true" focusable="false">
      <path d="M60 6q-16 12-4 30" fill="none" stroke="var(--encre-2)" strokeOpacity="0.55" strokeWidth="2" strokeLinecap="round" />
      <path d="M30 40 52 26h16l22 14v104a8 8 0 0 1-8 8H38a8 8 0 0 1-8-8z" fill="var(--surface)" stroke="var(--trait)" strokeWidth="2" strokeLinejoin="round" />
      <circle cx="60" cy="40" r="5" fill="none" stroke="var(--accent)" strokeWidth="3" />
      <rect x="42" y="62" width="36" height="5" rx="2.5" fill="var(--encre)" opacity="0.22" />
      <rect x="42" y="74" width="26" height="5" rx="2.5" fill="var(--encre)" opacity="0.12" />
      {/* code-barres simplifié */}
      {[42, 47, 50, 55, 60, 63, 68, 72, 75].map((x, i) => (
        <rect key={x} x={x} y="100" width={i % 3 === 0 ? 3 : 1.6} height="26" fill="var(--encre)" opacity="0.28" />
      ))}
      <rect x="42" y="134" width="36" height="8" rx="4" fill="var(--accent-doux)" />
    </svg>
  );
}

/** Bulles de savon (décor de fond). */
export function Bulles({ className }: Props) {
  const id = useId();
  return (
    <svg viewBox="0 0 120 120" className={className} aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id={`${id}-b`} cx="0.35" cy="0.3" r="0.75">
          {/* reflet blanc dans les deux thèmes : une bulle reste claire même la nuit */}
          <Stop offset="0" couleur="#ffffff" opacite={0.9} />
          <Stop offset="0.55" couleur="var(--accent)" opacite={0.16} />
          <Stop offset="1" couleur="var(--accent)" opacite={0.32} />
        </radialGradient>
      </defs>
      <circle cx="44" cy="62" r="34" fill={`url(#${id}-b)`} />
      <circle cx="92" cy="32" r="18" fill={`url(#${id}-b)`} />
      <circle cx="96" cy="92" r="11" fill={`url(#${id}-b)`} />
    </svg>
  );
}

/** Panier à linge vide : état « rien ici ». */
export function PanierVide({ className }: Props) {
  return (
    <svg viewBox="0 0 200 160" className={className} aria-hidden="true" focusable="false">
      <ellipse cx="100" cy="146" rx="70" ry="7" fill="var(--encre)" opacity="0.06" />
      <path d="M40 58h120l-12 80a8 8 0 0 1-8 7H60a8 8 0 0 1-8-7z" fill="var(--sable)" stroke="var(--trait)" strokeWidth="2" strokeLinejoin="round" />
      {[72, 90, 108, 126].map((y) => (
        <path key={y} d={`M${44 + (y - 58) * 0.15} ${y}h${112 - (y - 58) * 0.3}`} stroke="var(--encre)" strokeOpacity="0.07" strokeWidth="3" />
      ))}
      <rect x="32" y="48" width="136" height="14" rx="7" fill="var(--surface)" stroke="var(--trait)" strokeWidth="2" />
      <path d="M72 48q28-26 56 0" fill="none" stroke="var(--encre-2)" strokeOpacity="0.45" strokeWidth="4" strokeLinecap="round" />
      <circle cx="146" cy="30" r="9" fill="var(--lavande)" />
      <circle cx="162" cy="16" r="5" fill="var(--ciel)" />
    </svg>
  );
}
