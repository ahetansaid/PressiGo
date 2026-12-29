import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/db";
import { AnnoncesAtelier } from "@/components/atelier/annonces";
import { BoutonValider } from "@/components/atelier/bouton-valider";
import { ICONE_ETAPE } from "@/components/commande/suivi";
import { Icone, type NomIcone } from "@/components/icone";
import { LIBELLE_ETAPE } from "@/components/partenaire/etat-commande";
import { ETAPES } from "@/domain/commande/machine";
import { formaterJour, joursDeRetard, jourLocal } from "@/domain/dates";
import { exigerUtilisateur } from "@/lib/dal";
import { tableauAtelier, type CarteAtelier } from "@/lib/services/lectures-atelier";

export const metadata: Metadata = { title: "Tableau de l'atelier" };
export const instant = false; // session vérifiée à chaque navigation : voir ./layout.tsx

export default function TableauAtelier() {
  return <Tableau />;
}

async function Tableau() {
  const u = await exigerUtilisateur(["blanchisseur"]);
  const cartes = await tableauAtelier(db, u.pressingId);
  const aujourdHui = jourLocal();

  const aReceptionner = cartes.filter((c) => c.statut === "transmise");
  const enCours = cartes.filter((c) => c.statut === "en_traitement");
  const colonnes: { cle: string; titre: string; icone: NomIcone; cartes: CarteAtelier[] }[] = [
    { cle: "reception", titre: "À réceptionner", icone: "main", cartes: aReceptionner },
    ...ETAPES.map((e) => ({ cle: e, titre: LIBELLE_ETAPE[e], icone: ICONE_ETAPE[e], cartes: enCours.filter((c) => c.etape === e) })),
  ];

  return (
    <AnnoncesAtelier>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-[clamp(2.25rem,6vw,3.5rem)] leading-none tracking-[-0.02em]">Bonjour {u.nom.split(" ")[0]}</h1>
          <p className="mt-2 text-encre-2">
            {enCours.length} commande{enCours.length > 1 ? "s" : ""} en traitement · {aReceptionner.length} dépôt{aReceptionner.length > 1 ? "s" : ""} annoncé
            {aReceptionner.length > 1 ? "s" : ""}
          </p>
        </div>
        <Link
          href="/atelier/incidents/nouveau"
          className="inline-flex min-h-12 items-center gap-2 rounded-full px-5 font-semibold ring-1 ring-trait hover:bg-coque"
        >
          <Icone nom="alerte" /> Signaler un problème
        </Link>
      </div>

      <div className="relative mt-6 grid gap-4 lg:auto-cols-[minmax(15rem,1fr)] lg:grid-flow-col lg:overflow-x-auto lg:pb-2">
        {colonnes.map((col) => (
          <section key={col.cle} aria-labelledby={`col-${col.cle}`} className="rounded-3xl bg-creux p-3 ring-1 ring-trait">
            <h2 id={`col-${col.cle}`} className="flex items-center justify-between gap-2 px-2 py-1.5 font-semibold">
              <span className="inline-flex items-center gap-2">
                <Icone nom={col.icone} />
                {col.titre}
              </span>
              <span className="font-mono text-encre-2">
                {col.cartes.length}
                <span className="sr-only"> commande{col.cartes.length > 1 ? "s" : ""}</span>
              </span>
            </h2>
            {col.cartes.length === 0 ? (
              <p className="px-2 py-3 text-sm text-encre-2">Rien en attente</p>
            ) : (
              <ul className="mt-1 grid gap-2">
                {col.cartes.map((c) => (
                  <li key={c.id}>
                    <Carte c={c} retard={joursDeRetard(c.datePromise, aujourdHui)} />
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </div>
    </AnnoncesAtelier>
  );
}

function Carte({ c, retard }: { c: CarteAtelier; retard: number }) {
  return (
    <div className="rounded-2xl bg-surface p-4 ring-1 ring-trait">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link href={`/atelier/commandes/${c.id}`} className="inline-flex min-h-11 items-center font-mono text-lg underline-offset-4 hover:underline">
          {c.numero}
        </Link>
        <div className="flex flex-wrap gap-1.5">
          {retard > 0 ? <Badge icone="alerte" teinte="bg-alerte-fond text-alerte">Retard · {retard} j</Badge> : null}
          {c.reportee ? <Badge icone="horloge" teinte="bg-attente-fond text-attente">Reportée</Badge> : null}
          {c.incidentsOuverts > 0 ? (
            <Badge icone="alerte" teinte="bg-attente-fond text-attente">
              {c.incidentsOuverts} incident{c.incidentsOuverts > 1 ? "s" : ""}
            </Badge>
          ) : null}
        </div>
      </div>
      <p className="text-[0.9375rem] text-encre-2">
        {c.partenaire} · {c.articles} article{c.articles > 1 ? "s" : ""}
      </p>
      <p className="text-sm text-encre-2">Promise le {formaterJour(c.datePromise)}</p>
      <div className="mt-3">
        {c.statut === "transmise" ? (
          <Link
            href={`/atelier/commandes/${c.id}`}
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-accent px-4 text-sm font-semibold text-sur-accent"
          >
            Réceptionner <span className="sr-only">{c.numero}</span>
            <Icone nom="droite" className="size-4" />
          </Link>
        ) : c.etape ? (
          <BoutonValider commandeId={c.id} numero={c.numero} etape={c.etape} />
        ) : null}
      </div>
    </div>
  );
}

function Badge({ icone, teinte, children }: { icone: NomIcone; teinte: string; children: React.ReactNode }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-sm font-medium ${teinte}`}>
      <Icone nom={icone} className="size-3.5" />
      {children}
    </span>
  );
}
