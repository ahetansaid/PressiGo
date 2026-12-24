import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/db";
import { Icone } from "@/components/icone";
import { ROLES_COMPTE } from "@/domain/admin";
import { formaterHorodatage } from "@/domain/dates";
import { LIBELLE_ROLE } from "@/domain/roles";
import { formaterTelephone } from "@/domain/telephone";
import { exigerUtilisateur } from "@/lib/dal";
import { listerComptes, type Compte } from "@/lib/services/admin";
import { FormulaireCompte } from "./formulaire-compte";

export const metadata: Metadata = { title: "Comptes" };
export const instant = false; // session vérifiée à chaque navigation : voir ../layout.tsx

const PLURIEL: Record<string, string> = { partenaire: "Partenaires", blanchisseur: "Blanchisseurs", gestionnaire: "Gestionnaires", admin: "Administrateurs" };

export default function PageComptes() {
  return <Comptes />;
}

async function Comptes() {
  const u = await exigerUtilisateur(["admin"]);
  const comptes = await listerComptes(db, u.pressingId);

  return (
    <div className="mx-auto grid grid-cols-1 max-w-4xl gap-8">
      <div>
        <h1 className="font-display text-[clamp(2.25rem,6vw,3.5rem)] leading-none tracking-[-0.02em]">Comptes</h1>
        <p className="mt-3 max-w-[65ch] text-encre-2">
          Les personnes qui utilisent PressiGo, avec leur profil. Personne ne s&apos;inscrit seul : vous créez chaque compte et donnez un mot de passe provisoire,
          que la personne remplace à sa première connexion.
        </p>
      </div>

      <section aria-labelledby="titre-nouveau" className="grid gap-4 rounded-3xl bg-surface p-5 ring-1 ring-trait">
        <h2 id="titre-nouveau" className="flex items-center gap-2 text-xl font-semibold">
          <Icone nom="plus" /> Nouveau compte
        </h2>
        <FormulaireCompte />
      </section>

      {ROLES_COMPTE.map((role) => {
        const liste = comptes.filter((c) => c.role === role);
        return (
          <section key={role} aria-labelledby={`titre-${role}`} className="grid gap-3">
            <h2 id={`titre-${role}`} className="text-xl font-semibold">
              {PLURIEL[role]} · {liste.length}
            </h2>
            {liste.length === 0 ? (
              <p className="rounded-2xl bg-creux px-5 py-4 text-encre-2 ring-1 ring-trait">Aucun compte.</p>
            ) : (
              <ul className="grid gap-2">
                {liste.map((c) => (
                  <LigneCompte key={c.id} c={c} moi={c.id === u.id} />
                ))}
              </ul>
            )}
          </section>
        );
      })}
    </div>
  );
}

function LigneCompte({ c, moi }: { c: Compte; moi: boolean }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-surface px-4 py-3 ring-1 ring-trait">
      <div className="grid gap-0.5">
        <span className="font-medium">
          {c.nom}
          {moi ? <span className="ml-2 text-sm font-normal text-encre-2">(vous)</span> : null}
        </span>
        <span className="text-sm text-encre-2">
          <span className="font-mono">{formaterTelephone(c.telephone)}</span>
          {c.zone ? ` · ${c.zone}` : ""}
          {" · "}
          {c.derniereConnexion ? (
            <>
              dernière connexion le <time dateTime={c.derniereConnexion.toISOString()}>{formaterHorodatage(c.derniereConnexion)}</time>
            </>
          ) : (
            "jamais connecté"
          )}
        </span>
        <span className="flex flex-wrap gap-2 pt-1">
          {c.actif ? null : (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-alerte-fond px-2.5 py-0.5 text-sm font-medium text-alerte">
              <Icone nom="moins" className="size-4" /> Suspendu
            </span>
          )}
          {c.motDePasseAChanger ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-attente-fond px-2.5 py-0.5 text-sm font-medium text-attente">
              <Icone nom="horloge" className="size-4" /> Mot de passe provisoire
            </span>
          ) : null}
        </span>
      </div>
      <Link
        href={`/admin/comptes/${c.id}`}
        aria-label={`Gérer le compte de ${c.nom} (${LIBELLE_ROLE[c.role].toLowerCase()})`}
        className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 font-medium ring-1 ring-trait hover:bg-coque"
      >
        Gérer <Icone nom="droite" className="size-4" />
      </Link>
    </li>
  );
}
