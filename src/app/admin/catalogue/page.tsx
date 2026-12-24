import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/db";
import { Icone } from "@/components/icone";
import { formaterFCFA } from "@/domain/montants";
import { exigerUtilisateur } from "@/lib/dal";
import { listerCatalogue } from "@/lib/services/admin";
import { FormulaireArticle } from "./formulaire-article";

export const metadata: Metadata = { title: "Catalogue et tarifs" };
export const instant = false; // session vérifiée à chaque navigation : voir ../layout.tsx

export default function PageCatalogue({ searchParams }: PageProps<"/admin/catalogue">) {
  return <Catalogue searchParams={searchParams} />;
}

async function Catalogue({ searchParams }: { searchParams: PageProps<"/admin/catalogue">["searchParams"] }) {
  const u = await exigerUtilisateur(["admin"]);
  const [articles, params] = await Promise.all([listerCatalogue(db, u.pressingId), searchParams]);
  // bandeau : seul un identifiant présent dans CE catalogue est repris de l'adresse
  const modifie = typeof params.modifie === "string" ? articles.find((a) => a.id === params.modifie) : undefined;
  const actifs = articles.filter((a) => a.actif);
  const retires = articles.filter((a) => !a.actif);

  return (
    <div className="mx-auto grid grid-cols-1 max-w-5xl gap-8">
      <div>
        <h1 className="font-display text-[clamp(2.25rem,6vw,3.5rem)] leading-none tracking-[-0.02em]">Catalogue et tarifs</h1>
        <p className="mt-3 max-w-[65ch] text-encre-2">
          Chaque article a deux prix : ce que le client paie au partenaire, et ce que le partenaire doit au pressing. Les partenaires choisissent dans cette liste
          en prenant une commande.
        </p>
      </div>

      {modifie ? (
        <p role="status" className="flex items-start gap-2 rounded-2xl bg-ok-fond px-4 py-3 text-ok">
          <Icone nom="check" className="mt-0.5 size-5" />
          <span>« {modifie.nom} » est enregistré. Les nouvelles commandes suivront ces prix.</span>
        </p>
      ) : null}

      <section aria-labelledby="titre-actifs" className="grid grid-cols-1 gap-3">
        <h2 id="titre-actifs" className="text-xl font-semibold">
          Proposés aux partenaires · {actifs.length}
        </h2>
        <Tableau articles={actifs} legende="Articles proposés aux partenaires" />
      </section>

      <section aria-labelledby="titre-ajout" className="grid gap-4 rounded-3xl bg-surface p-5 ring-1 ring-trait">
        <h2 id="titre-ajout" className="flex items-center gap-2 text-xl font-semibold">
          <Icone nom="plus" /> Nouvel article
        </h2>
        <FormulaireArticle />
      </section>

      {retires.length > 0 ? (
        <section aria-labelledby="titre-retires" className="grid grid-cols-1 gap-3">
          <h2 id="titre-retires" className="text-xl font-semibold">
            Retirés · {retires.length}
          </h2>
          <p className="text-encre-2">Plus proposés pour les nouvelles commandes ; ils restent dans l&apos;historique.</p>
          <Tableau articles={retires} legende="Articles retirés du catalogue" />
        </section>
      ) : null}
    </div>
  );
}

function Tableau({ articles, legende }: { articles: Awaited<ReturnType<typeof listerCatalogue>>; legende: string }) {
  if (articles.length === 0) return <p className="rounded-2xl bg-creux px-5 py-4 text-encre-2 ring-1 ring-trait">Aucun article.</p>;
  const id = `legende-${legende.length}`;
  return (
    // relative : le libellé sr-only (position absolue) reste dans la zone défilante au lieu d'élargir la page
    <div className="relative overflow-x-auto rounded-3xl bg-surface ring-1 ring-trait" role="region" aria-labelledby={id} tabIndex={0}>
      <table className="w-full min-w-[40rem] text-left">
        <caption id={id} className="sr-only">
          {legende}
        </caption>
        <thead className="text-sm text-encre-2">
          <tr className="border-b border-trait">
            <th scope="col" className="px-5 py-3 font-medium">Article</th>
            <th scope="col" className="px-3 py-3 text-right font-medium">Prix client</th>
            <th scope="col" className="px-3 py-3 text-right font-medium">Prix pressing</th>
            <th scope="col" className="px-3 py-3 text-right font-medium">Marge partenaire</th>
            <th scope="col" className="px-5 py-3 font-medium">
              <span className="sr-only">Action</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {articles.map((a) => (
            <tr key={a.id} className="border-b border-trait last:border-0">
              <th scope="row" className="px-5 py-3 font-normal">
                <span className="block font-medium">{a.nom}</span>
                <span className="block text-sm text-encre-2">
                  <span className="font-mono">{a.code}</span> · {a.utilisations === 0 ? "jamais commandé" : `${a.utilisations} ligne${a.utilisations > 1 ? "s" : ""} de commande`}
                </span>
              </th>
              <td className="px-3 py-3 text-right font-mono">{formaterFCFA(a.prixClient)}</td>
              <td className="px-3 py-3 text-right font-mono">{formaterFCFA(a.prixPressing)}</td>
              <td className="px-3 py-3 text-right font-mono">{formaterFCFA(a.prixClient - a.prixPressing)}</td>
              <td className="px-5 py-3 text-right">
                <Link
                  href={`/admin/catalogue/${a.id}`}
                  aria-label={`Modifier ${a.nom}`}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 font-medium ring-1 ring-trait hover:bg-coque"
                >
                  Modifier
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
