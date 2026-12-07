/** Icônes au trait fin (1,5 px), reprises du prototype Fusion. Décoratives par défaut. */
const TRACES = {
  cintre: "M12 7.5V6.2a1.9 1.9 0 1 0-1.9-1.9M12 7.5 3 14.2a1 1 0 0 0 .6 1.8h16.8a1 1 0 0 0 .6-1.8L12 7.5z",
  check: "M5 12.5l4.5 4.5L19 7",
  etiquette: "M3.5 12.2V4.5a1 1 0 0 1 1-1h7.7l8.3 8.3a1.5 1.5 0 0 1 0 2.1l-6.2 6.2a1.5 1.5 0 0 1-2.1 0L3.5 12.2zM8 7.2a.8.8 0 1 0 0 1.6.8.8 0 0 0 0-1.6z",
  goutte: "M12 3.2c3.6 4.3 6 7.5 6 10.6a6 6 0 0 1-12 0c0-3.1 2.4-6.3 6-10.6z",
  tri: "M12 3.5l8.5 4.6L12 12.7 3.5 8.1 12 3.5zM3.5 12.3l8.5 4.6 8.5-4.6M3.5 16.4l8.5 4.6 8.5-4.6",
  fer: "M3 17.5h17.5c0-5-3.4-8.8-8.8-8.8H8.2M3 17.5l1.6-4.2h7.6M7 20.5h10",
  boite: "M3.5 7.5L12 3.5l8.5 4v9L12 20.5l-8.5-4v-9zM3.5 7.5l8.5 4 8.5-4M12 11.5v9",
  sac: "M5.5 8h13l-.9 12.5H6.4L5.5 8zM9 8V6.5a3 3 0 0 1 6 0V8",
  telephone: "M8 2.5h8a1.5 1.5 0 0 1 1.5 1.5v16a1.5 1.5 0 0 1-1.5 1.5H8A1.5 1.5 0 0 1 6.5 20V4A1.5 1.5 0 0 1 8 2.5zM10.5 18.5h3",
  main: "M7.5 12.5V6a1.5 1.5 0 0 1 3 0v5M10.5 10V4.5a1.5 1.5 0 0 1 3 0V10M13.5 10V5.5a1.5 1.5 0 0 1 3 0V12M16.5 9.5a1.5 1.5 0 0 1 3 0V14a6.5 6.5 0 0 1-6.5 6.5h-1A6.5 6.5 0 0 1 6.4 17l-2.2-3.6a1.5 1.5 0 0 1 2.4-1.7l.9 1",
  cloche: "M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15L6 16.5zM10 20.5h4",
  graphique: "M4 20V10M10 20V4M16 20v-7M22 20H2",
  bouclier: "M12 3l7.5 3v5.5c0 4.5-3.2 8.2-7.5 9.5-4.3-1.3-7.5-5-7.5-9.5V6L12 3zM8.8 12.2l2.2 2.2 4.3-4.4",
  journal: "M6 3.5h10.5l3 3v14H6a1.5 1.5 0 0 1-1.5-1.5V5A1.5 1.5 0 0 1 6 3.5zM8.5 9h8M8.5 13h8M8.5 17h5",
  portefeuille: "M4 7.5h14.5a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5.5a2 2 0 0 1-2-2v-12a2 2 0 0 1 2-2H16M16.5 13a1 1 0 1 0 0 2 1 1 0 0 0 0-2z",
  groupe: "M9 5.7a3.3 3.3 0 1 0 0 6.6 3.3 3.3 0 0 0 0-6.6zM3 19.5c.8-3.6 3.3-5.3 6-5.3s5.2 1.7 6 5.3M15.5 5.8a3.2 3.2 0 0 1 0 6.3M17.5 14.5c2 .6 3.2 2.2 3.6 5",
  alerte: "M12 4l9 15.5H3L12 4zM12 10v4.5M12 17.2v.01",
  fleche: "M7 17L17 7M9 7h8v8",
  lune: "M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z",
  oeil: "M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z",
  oeilBarre: "M3 3l18 18M10.6 6.1A9.7 9.7 0 0 1 12 6c6 0 9.5 6 9.5 6a17 17 0 0 1-2.8 3.5M6.6 7.6C4 9.4 2.5 12 2.5 12S6 18 12 18c1.5 0 2.9-.4 4.1-1M9.9 9.9a3 3 0 0 0 4.2 4.2",
  sortie: "M14.5 4.5h3a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2h-3M10 16.5l4.5-4.5L10 7.5M14.5 12H4",
  soleil: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4",
  plus: "M12 5v14M5 12h14",
  moins: "M5 12h14",
  gauche: "M15 5l-7 7 7 7",
  droite: "M9 5l7 7-7 7",
  horloge: "M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM12 7.5V12l3 2",
  calendrier: "M6.5 5h11a3 3 0 0 1 3 3v9.5a3 3 0 0 1-3 3h-11a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3zM3.5 10h17M8 3v4M16 3v4",
  personne: "M12 4.7a3.8 3.8 0 1 0 0 7.6 3.8 3.8 0 0 0 0-7.6zM4.5 20.5c1-4.2 4.2-6.2 7.5-6.2s6.5 2 7.5 6.2",
} as const;

export type NomIcone = keyof typeof TRACES;

export function Icone({ nom, className = "size-5", titre }: { nom: NomIcone; className?: string; titre?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={`shrink-0 fill-none stroke-current ${className}`}
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden={titre ? undefined : true}
      role={titre ? "img" : undefined}
    >
      {titre ? <title>{titre}</title> : null}
      <path d={TRACES[nom]} />
    </svg>
  );
}
