import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/db";
import { Icone } from "@/components/icone";
import { formaterHorodatage } from "@/domain/dates";
import { exigerUtilisateur } from "@/lib/dal";
import { remisesAtelier, type RemiseAtelier } from "@/lib/services/lectures-atelier";

export const metadata: Metadata = { title: "Remises au partenaire" };
export const instant = false; // session vérifiée à chaque navigation : voir ../layout.tsx

export default function PageRemises() {
  return <Remises />;
}

async function Remises() {
  const u = await exigerUtilisateur(["blanchisseur"]);
  const { enAttente, confirmeesAujourdhui } = await remisesAtelier(db, u.pressingId);

  return (
    <div className="mx-auto grid max-w-3xl gap-6">
      <div>
        <h1 className="font-display text-[clamp(2.25rem,6vw,3.5rem)] leading-none tracking-[-0.02em]">Remises au partenaire</h1>
        <p className="mt-3 max-w-[65ch] text-encre-2">
          Le partenaire vérifie ses articles au comptoir et confirme la récupération sur son téléphone. Sa confirmation vaut signature : la
          responsabilité lui est alors transférée.
        </p>
      </div>

      <section aria-labelledby="titre-attente" className="grid gap-3">
        <h2 id="titre-attente" className="flex items-center gap-2 text-lg font-semibold">
          <Icone nom="horloge" /> En attente du partenaire · {enAttente.length}
        </h2>
        {enAttente.length === 0 ? (
          <p className="rounded-2xl bg-creux px-5 py-4 text-encre-2 ring-1 ring-trait">Aucune commande prête en attente.</p>
        ) : (
          <Liste remises={enAttente} libelle="Prête depuis" etat="attente" />
        )}
      </section>

      <section aria-labelledby="titre-confirmees" className="grid gap-3">
        <h2 id="titre-confirmees" className="flex items-center gap-2 text-lg font-semibold">
          <Icone nom="check" /> Remises confirmées aujourd&apos;hui · {confirmeesAujourdhui.length}
        </h2>
        {confirmeesAujourdhui.length === 0 ? (
          <p className="rounded-2xl bg-creux px-5 py-4 text-encre-2 ring-1 ring-trait">Aucune remise confirmée aujourd&apos;hui.</p>
        ) : (
          <Liste remises={confirmeesAujourdhui} libelle="Confirmée le" etat="ok" />
        )}
      </section>
    </div>
  );
}

function Liste({ remises, libelle, etat }: { remises: RemiseAtelier[]; libelle: string; etat: "attente" | "ok" }) {
  return (
    <ul className="grid gap-2">
      {remises.map((r) => (
        <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-surface px-4 py-3 ring-1 ring-trait">
          <div>
            <Link href={`/atelier/commandes/${r.id}`} className="inline-flex min-h-11 items-center font-mono text-lg underline-offset-4 hover:underline">
              {r.numero}
            </Link>
            <p className="text-[0.9375rem] text-encre-2">
              {r.partenaire} · {r.articles} article{r.articles > 1 ? "s" : ""}
              {r.depuis ? (
                <>
                  {" · "}
                  {libelle} <time dateTime={r.depuis.toISOString()}>{formaterHorodatage(r.depuis)}</time>
                </>
              ) : null}
            </p>
          </div>
          {etat === "ok" ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-ok-fond px-2.5 py-1 text-sm font-medium text-ok">
              <Icone nom="check" className="size-4" /> Remise confirmée
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-attente-fond px-2.5 py-1 text-sm font-medium text-attente">
              <Icone nom="horloge" className="size-4" /> En attente du partenaire
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}
