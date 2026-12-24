import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/db";
import { Icone, type NomIcone } from "@/components/icone";
import { ROLES_COMPTE, libelleAction } from "@/domain/admin";
import { ajouterJours, formaterHorodatage, jourLocal } from "@/domain/dates";
import { LIBELLE_ROLE } from "@/domain/roles";
import { exigerUtilisateur } from "@/lib/dal";
import { lireJournal, listerCatalogue, listerComptes } from "@/lib/services/admin";

export const metadata: Metadata = { title: "Administration" };
export const instant = false; // session vérifiée à chaque navigation : voir ./layout.tsx

export default function AccueilAdmin() {
  return <Accueil />;
}

async function Accueil() {
  const u = await exigerUtilisateur(["admin"]);
  const aujourdHui = jourLocal();
  const [comptes, catalogue, { entrees }] = await Promise.all([
    listerComptes(db, u.pressingId),
    listerCatalogue(db, u.pressingId),
    lireJournal(db, u.pressingId, { periode: { du: ajouterJours(aujourdHui, -30), au: aujourdHui }, page: 1 }),
  ]);
  const provisoires = comptes.filter((c) => c.actif && c.motDePasseAChanger);
  const suspendus = comptes.filter((c) => !c.actif).length;

  return (
    <div className="grid gap-10">
      <div>
        <h1 className="font-display text-[clamp(2.25rem,6vw,3.5rem)] leading-none tracking-[-0.02em]">Bonjour {u.nom.split(" ")[0]}</h1>
        <p className="mt-2 text-encre-2">Comptes, catalogue, réglages du pressing et journal d&apos;activité.</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Tuile
          href="/admin/comptes"
          icone="groupe"
          titre={`${comptes.filter((c) => c.actif).length} comptes actifs`}
          detail={ROLES_COMPTE.map((r) => `${comptes.filter((c) => c.role === r && c.actif).length} ${LIBELLE_ROLE[r].toLowerCase()}`).join(" · ") + (suspendus ? ` · ${suspendus} suspendu${suspendus > 1 ? "s" : ""}` : "")}
        />
        <Tuile
          href="/admin/catalogue"
          icone="etiquette"
          titre={`${catalogue.filter((a) => a.actif).length} articles au catalogue`}
          detail={catalogue.some((a) => !a.actif) ? `${catalogue.filter((a) => !a.actif).length} retirés` : "Tous proposés aux partenaires"}
        />
      </div>

      {provisoires.length > 0 ? (
        <section aria-labelledby="titre-provisoires" className="grid gap-3 rounded-3xl bg-surface p-5 ring-1 ring-trait">
          <h2 id="titre-provisoires" className="flex items-center gap-2 text-lg font-semibold">
            <Icone nom="horloge" className="size-5 text-attente" /> En attente de première connexion · {provisoires.length}
          </h2>
          <p className="text-encre-2">Ces personnes n&apos;ont pas encore remplacé leur mot de passe provisoire.</p>
          <ul className="grid gap-1">
            {provisoires.slice(0, 6).map((c) => (
              <li key={c.id}>
                <Link href={`/admin/comptes/${c.id}`} className="inline-flex min-h-11 items-center font-medium text-accent underline-offset-4 hover:underline">
                  {c.nom} ({LIBELLE_ROLE[c.role].toLowerCase()})
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section aria-labelledby="titre-recentes" className="grid gap-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="titre-recentes" className="text-xl font-semibold">
            Dernières actions
          </h2>
          <Link href="/admin/journal" className="inline-flex min-h-11 items-center gap-1.5 font-medium text-accent underline-offset-4 hover:underline">
            Tout le journal <Icone nom="droite" className="size-4" />
          </Link>
        </div>
        {entrees.length === 0 ? (
          <p className="rounded-2xl bg-creux px-5 py-4 text-encre-2 ring-1 ring-trait">Aucune action ces 30 derniers jours.</p>
        ) : (
          <ol className="grid gap-2">
            {entrees.slice(0, 8).map((e) => (
              <li key={e.id} className="flex flex-wrap items-baseline justify-between gap-x-3 rounded-2xl bg-surface px-4 py-3 ring-1 ring-trait">
                <span>
                  <span className="font-medium">{libelleAction(e.action)}</span>
                  <span className="text-encre-2"> · {e.auteur ?? "Système"}</span>
                </span>
                <time dateTime={e.creeLe.toISOString()} className="text-sm text-encre-2">
                  {formaterHorodatage(e.creeLe)}
                </time>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}

function Tuile({ href, icone, titre, detail }: { href: string; icone: NomIcone; titre: string; detail: string }) {
  return (
    <Link href={href} className="flex items-start gap-4 rounded-3xl bg-surface p-5 ring-1 ring-trait transition-shadow duration-300 hover:shadow-fusion">
      <span className="grid size-12 shrink-0 place-items-center rounded-full bg-accent-doux text-accent">
        <Icone nom={icone} />
      </span>
      <span className="grid gap-0.5">
        <span className="text-lg font-semibold">{titre}</span>
        <span className="text-encre-2">{detail}</span>
      </span>
    </Link>
  );
}
