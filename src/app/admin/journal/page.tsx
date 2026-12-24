import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/db";
import { Icone } from "@/components/icone";
import { CLASSE_CHAMP } from "@/components/partenaire/formulaire-client";
import { estFamilleJournal, FAMILLES_JOURNAL, libelleAction } from "@/domain/admin";
import { formaterHorodatage, jourLocal } from "@/domain/dates";
import { lirePeriode } from "@/domain/finances";
import { LIBELLE_ROLE } from "@/domain/roles";
import { exigerUtilisateur } from "@/lib/dal";
import { lireJournal, listerComptes, type EntreeJournal } from "@/lib/services/admin";

export const metadata: Metadata = { title: "Journal d'activité" };
export const instant = false; // session vérifiée à chaque navigation : voir ../layout.tsx

export default function PageJournal({ searchParams }: PageProps<"/admin/journal">) {
  return <Journal searchParams={searchParams} />;
}

const un = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);

/** Détails lisibles : « champ : avant → après » pour les modifications, clés simples sinon. Texte seul, jamais de HTML. */
function resumeDetails(d: Record<string, unknown> | null): string[] {
  if (!d) return [];
  const lignes: string[] = [];
  const valeur = (x: unknown) => (x === null || x === undefined || x === "" ? "—" : typeof x === "object" ? JSON.stringify(x) : String(x));
  for (const [k, v] of Object.entries(d)) {
    if (k === "changes" && v && typeof v === "object") {
      for (const [c, ch] of Object.entries(v as Record<string, { avant?: unknown; apres?: unknown }>)) lignes.push(`${c} : ${valeur(ch?.avant)} → ${valeur(ch?.apres)}`);
    } else lignes.push(`${k} : ${valeur(v)}`);
  }
  return lignes.slice(0, 8);
}

async function Journal({ searchParams }: { searchParams: PageProps<"/admin/journal">["searchParams"] }) {
  const u = await exigerUtilisateur(["admin"]);
  const p = await searchParams;
  const aujourdHui = jourLocal();
  const { periode, erreur } = lirePeriode(p.du, p.au, aujourdHui);
  const famille = estFamilleJournal(un(p.famille)) ? (un(p.famille) as keyof typeof FAMILLES_JOURNAL) : undefined;
  const comptes = await listerComptes(db, u.pressingId);
  const auteurId = comptes.some((c) => c.id === un(p.auteur)) ? un(p.auteur) : undefined;
  const page = Math.max(1, Math.min(1000, Number.parseInt(un(p.page) ?? "1", 10) || 1));
  const { entrees, suivante } = await lireJournal(db, u.pressingId, { famille, auteurId, periode, page });

  const lien = (n: number) => {
    const q = new URLSearchParams({ du: periode.du, au: periode.au, page: String(n) });
    if (famille) q.set("famille", famille);
    if (auteurId) q.set("auteur", auteurId);
    return `/admin/journal?${q.toString()}`;
  };

  return (
    <div className="mx-auto grid grid-cols-1 max-w-4xl gap-6">
      <div>
        <h1 className="font-display text-[clamp(2.25rem,6vw,3.5rem)] leading-none tracking-[-0.02em]">Journal d&apos;activité</h1>
        <p className="mt-3 max-w-[65ch] text-encre-2">
          Chaque action enregistrée sur la plateforme : qui, quoi, quand. Le journal ne peut être ni modifié ni effacé.
        </p>
      </div>

      <form action="/admin/journal" method="get" className="grid grid-cols-1 gap-4 rounded-3xl bg-surface p-5 ring-1 ring-trait sm:grid-cols-2 lg:grid-cols-4 lg:items-end">
        <div className="grid gap-1.5">
          <label htmlFor="filtre-famille" className="font-medium">
            Type d&apos;action
          </label>
          <select id="filtre-famille" name="famille" defaultValue={famille ?? ""} className={CLASSE_CHAMP}>
            <option value="">Toutes</option>
            {Object.entries(FAMILLES_JOURNAL).map(([k, l]) => (
              <option key={k} value={k}>
                {l}
              </option>
            ))}
          </select>
        </div>
        <div className="grid gap-1.5">
          <label htmlFor="filtre-auteur" className="font-medium">
            Personne
          </label>
          <select id="filtre-auteur" name="auteur" defaultValue={auteurId ?? ""} className={CLASSE_CHAMP}>
            <option value="">Tout le monde</option>
            {comptes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nom} ({LIBELLE_ROLE[c.role].toLowerCase()})
              </option>
            ))}
          </select>
        </div>
        <div className="grid gap-1.5">
          <label htmlFor="filtre-du" className="font-medium">
            Du
          </label>
          <input id="filtre-du" type="date" name="du" required defaultValue={periode.du} max={aujourdHui} className={CLASSE_CHAMP} />
        </div>
        <div className="grid gap-1.5">
          <label htmlFor="filtre-au" className="font-medium">
            Au
          </label>
          <input id="filtre-au" type="date" name="au" required defaultValue={periode.au} className={CLASSE_CHAMP} />
        </div>
        <button type="submit" className="inline-flex min-h-12 w-fit items-center gap-2 rounded-full px-5 font-semibold ring-1 ring-trait hover:bg-coque">
          <Icone nom="journal" /> Afficher
        </button>
      </form>

      {erreur ? (
        <p role="alert" className="flex items-start gap-2 rounded-2xl bg-attente-fond px-4 py-3 text-attente">
          <Icone nom="alerte" className="mt-0.5 size-5" />
          <span>{erreur}</span>
        </p>
      ) : null}

      <section aria-labelledby="titre-entrees" className="grid grid-cols-1 gap-3">
        <h2 id="titre-entrees" className="text-xl font-semibold">
          {entrees.length === 0 ? "Aucune action" : `Actions ${(page - 1) * 50 + 1} à ${(page - 1) * 50 + entrees.length}`}
          <span className="text-base font-normal text-encre-2"> · de la plus récente à la plus ancienne</span>
        </h2>
        {entrees.length === 0 ? (
          <p className="rounded-2xl bg-creux px-5 py-4 text-encre-2 ring-1 ring-trait">Aucune action ne correspond à ces filtres.</p>
        ) : (
          <ol className="grid gap-2">
            {entrees.map((e) => (
              <Entree key={e.id} e={e} />
            ))}
          </ol>
        )}
      </section>

      {page > 1 || suivante ? (
        <nav aria-label="Pages du journal" className="flex flex-wrap items-center gap-3">
          {page > 1 ? (
            <Link href={lien(page - 1)} className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 font-medium ring-1 ring-trait hover:bg-coque">
              <Icone nom="gauche" className="size-4" /> Plus récentes
            </Link>
          ) : null}
          <span className="text-encre-2">Page {page}</span>
          {suivante ? (
            <Link href={lien(page + 1)} className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 font-medium ring-1 ring-trait hover:bg-coque">
              Plus anciennes <Icone nom="droite" className="size-4" />
            </Link>
          ) : null}
        </nav>
      ) : null}
    </div>
  );
}

function Entree({ e }: { e: EntreeJournal }) {
  const details = resumeDetails(e.details);
  return (
    <li className="grid gap-1 rounded-2xl bg-surface px-4 py-3 ring-1 ring-trait">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <span className="font-medium">{libelleAction(e.action)}</span>
        <time dateTime={e.creeLe.toISOString()} className="text-sm text-encre-2">
          {formaterHorodatage(e.creeLe)}
        </time>
      </div>
      <p className="text-sm text-encre-2">
        {e.auteur ? `${e.auteur}${e.role ? ` (${LIBELLE_ROLE[e.role].toLowerCase()})` : ""}` : "Système"}
      </p>
      {details.length > 0 ? (
        <ul className="mt-1 grid gap-0.5 text-sm">
          {details.map((d, i) => (
            <li key={i} className="font-mono [overflow-wrap:anywhere]">
              {d}
            </li>
          ))}
        </ul>
      ) : null}
    </li>
  );
}
