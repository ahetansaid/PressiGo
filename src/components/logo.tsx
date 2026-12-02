import { Icone } from "./icone";

/** Logo PressiGo : pastille cintre + « Pressi » en Geist et « Go » en Instrument Serif italique. */
export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <span className="grid size-9 place-items-center rounded-xl bg-accent text-sur-accent shadow-[0_8px_20px_-10px_var(--accent)]">
        <Icone nom="cintre" className="size-5" />
      </span>
      <span className="text-lg font-semibold tracking-tight">
        Pressi<em className="font-display text-[1.35em] font-normal leading-none text-accent">Go</em>
      </span>
    </span>
  );
}
