import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { db } from "@/db";
import { Icone, type NomIcone } from "@/components/icone";
import { LIBELLE_ETAPE } from "@/components/partenaire/etat-commande";
import { formaterJour, jourLocal } from "@/domain/dates";
import { premierDuMois } from "@/domain/finances";
import { LIBELLE_STATUT_INCIDENT, LIBELLE_TYPE_INCIDENT } from "@/domain/incident";
import { formaterFCFA } from "@/domain/montants";
import { exigerUtilisateur } from "@/lib/dal";
import { alertesDuPressing, type AlerteRetard } from "@/lib/services/alertes";
import { situationFinanciere } from "@/lib/services/finances";
import { paiementsDuPressing } from "@/lib/services/paiements";

export const metadata: Metadata = { title: "Gestion" };
export const instant = false; // session vérifiée à chaque navigation : voir ./layout.tsx

/** Lignes affichées par alerte ; le reste est résumé. */
const APERCU = 5;

export default function AccueilGestion() {
  return <Accueil />;
}

const pluriel = (n: number, mot: string) => `${n} ${mot}${n > 1 ? "s" : ""}`;

function ouEnEst(r: AlerteRetard): string {
  if (r.statut === "transmise") return "pas encore déposée par le partenaire";
  if (r.statut === "prete") return "prête, pas encore récupérée par le partenaire";
  return r.etape ? `à l'atelier, étape ${LIBELLE_ETAPE[r.etape].toLowerCase()}` : "à l'atelier";
}

async function Accueil() {
  const u = await exigerUtilisateur(["gestionnaire"]);
  const aujourdHui = jourLocal();
  const [alertes, { aTraiter }, mois] = await Promise.all([
    alertesDuPressing(db, u.pressingId),
    paiementsDuPressing(db, u.pressingId),
    situationFinanciere(db, u.pressingId, { du: premierDuMois(aujourdHui), au: aujourdHui }),
  ]);
  const incidentsATraiter = alertes.incidents.length;

  return (
    <div className="grid gap-10">
      <div>
        <h1 className="font-display text-[clamp(2.25rem,6vw,3.5rem)] leading-none tracking-[-0.02em]">Bonjour {u.nom.split(" ")[0]}</h1>
        <p className="mt-2 text-encre-2">Ce qui demande votre attention, puis la situation du mois.</p>
      </div>

      <section aria-labelledby="titre-a-faire" className="grid gap-3">
        <h2 id="titre-a-faire" className="text-xl font-semibold">
          À faire
        </h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <Tuile
            href="/gestion/paiements"
            icone="portefeuille"
            titre={`${pluriel(aTraiter.length, "paiement")} à confirmer`}
            detail={aTraiter.length > 0 ? `${formaterFCFA(aTraiter.reduce((s, p) => s + p.montant, 0))} déclarés par les partenaires` : "Rien en attente"}
            attention={aTraiter.length > 0}
          />
          <Tuile
            href="/gestion/incidents"
            icone="alerte"
            titre={`${pluriel(incidentsATraiter, "incident")} à traiter`}
            detail={incidentsATraiter > 0 ? "Articles endommagés, tachés ou perdus signalés par l'atelier" : "Aucun incident en cours"}
            attention={incidentsATraiter > 0}
          />
        </div>
      </section>

      <section aria-labelledby="titre-alertes" className="grid gap-4">
        <h2 id="titre-alertes" className="flex items-center gap-2 text-xl font-semibold">
          <Icone nom={alertes.total > 0 ? "alerte" : "check"} className={`size-6 ${alertes.total > 0 ? "text-alerte" : "text-ok"}`} />
          Alertes · {alertes.total}
        </h2>
        {alertes.total === 0 ? (
          <p className="flex items-start gap-2 rounded-2xl bg-ok-fond px-4 py-3 text-ok">
            <Icone nom="check" className="mt-0.5 size-5" />
            <span>Aucune alerte : pas de retard, pas d&apos;étape bloquée, pas d&apos;incident ouvert, tous les soldes sous le seuil.</span>
          </p>
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            <Alerte
              titre="Commandes en retard"
              aide="Date promise dépassée, articles pas encore rendus au partenaire."
              nombre={alertes.retards.length}
              lignes={alertes.retards.slice(0, APERCU).map((r) => (
                <li key={r.id}>
                  <span className="font-mono font-medium">{r.numero}</span> · {r.partenaire}
                  <span className="block text-sm text-encre-2">
                    promise le {formaterJour(r.datePromise)}, {pluriel(r.joursRetard, "jour")} de retard · {ouEnEst(r)}
                  </span>
                </li>
              ))}
            />
            <Alerte
              titre="Étapes bloquées"
              aide={`Commandes à l'atelier sans validation depuis plus de ${alertes.delaiEtapeBloqueeHeures} h.`}
              nombre={alertes.blocages.length}
              lignes={alertes.blocages.slice(0, APERCU).map((b) => (
                <li key={b.id}>
                  <span className="font-mono font-medium">{b.numero}</span> · {b.partenaire}
                  <span className="block text-sm text-encre-2">
                    {LIBELLE_ETAPE[b.etape]} à faire · rien de validé depuis {b.heures >= 48 ? pluriel(Math.floor(b.heures / 24), "jour") : `${b.heures} h`}
                  </span>
                </li>
              ))}
            />
            <Alerte
              titre="Incidents non résolus"
              aide="Déclarés ou en traitement."
              nombre={alertes.incidents.length}
              lien={{ href: "/gestion/incidents", libelle: "Traiter les incidents" }}
              lignes={alertes.incidents.slice(0, APERCU).map((i) => (
                <li key={i.id}>
                  <span className="font-mono font-medium">{i.numero}</span> · {LIBELLE_TYPE_INCIDENT[i.type]} sur <span className="font-mono">{i.commande}</span>
                  <span className="block text-sm text-encre-2">
                    {LIBELLE_STATUT_INCIDENT[i.statut]} · {i.jours === 0 ? "signalé aujourd'hui" : `signalé il y a ${pluriel(i.jours, "jour")}`}
                  </span>
                </li>
              ))}
            />
            <Alerte
              titre="Soldes au-dessus du seuil"
              aide={`Partenaires qui doivent plus de ${formaterFCFA(alertes.seuil)}.`}
              nombre={alertes.soldes.length}
              lien={{ href: "/gestion/partenaires", libelle: "Voir les comptes et envoyer un rappel" }}
              lignes={alertes.soldes.slice(0, APERCU).map((c) => (
                <li key={c.id}>
                  <span className="font-medium">{c.nom}</span> · <span className="font-mono">{formaterFCFA(c.solde)}</span>
                  {c.enAttente > 0 ? <span className="block text-sm text-encre-2">{formaterFCFA(c.enAttente)} déclarés, à confirmer</span> : null}
                </li>
              ))}
            />
          </div>
        )}
      </section>

      <section aria-labelledby="titre-mois" className="grid gap-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="titre-mois" className="text-xl font-semibold">
            Ce mois-ci
          </h2>
          <Link href="/gestion/finances" className="inline-flex min-h-11 items-center gap-1.5 font-medium text-accent underline-offset-4 hover:underline">
            Détail des mouvements <Icone nom="droite" className="size-4" />
          </Link>
        </div>
        <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Chiffre terme="Encaissé" valeur={formaterFCFA(mois.encaisse)} />
          <Chiffre terme="Dépenses et indemnisations" valeur={formaterFCFA(mois.depenses + mois.indemnisations)} />
          <Chiffre terme="Trésorerie du mois" valeur={`${mois.tresorerie < 0 ? "− " : ""}${formaterFCFA(Math.abs(mois.tresorerie))}`} />
          <Chiffre terme="Reste dû par les partenaires" valeur={formaterFCFA(mois.resteDu)} />
        </dl>
      </section>
    </div>
  );
}

function Alerte({
  titre,
  aide,
  nombre,
  lignes,
  lien,
}: {
  titre: string;
  aide: string;
  nombre: number;
  lignes: ReactNode[];
  lien?: { href: string; libelle: string };
}) {
  const id = `alerte-${titre.toLowerCase().replace(/[^a-z]+/g, "-")}`;
  return (
    <section aria-labelledby={id} className={`grid content-start gap-2 rounded-3xl p-5 ring-1 ${nombre > 0 ? "bg-surface ring-trait" : "bg-creux ring-trait"}`}>
      <h3 id={id} className="flex items-center gap-2 text-lg font-semibold">
        <Icone nom={nombre > 0 ? "alerte" : "check"} className={`size-5 ${nombre > 0 ? "text-alerte" : "text-ok"}`} />
        {titre} · {nombre}
      </h3>
      <p className="text-sm text-encre-2">{aide}</p>
      {nombre === 0 ? (
        <p className="text-encre-2">Rien à signaler.</p>
      ) : (
        <>
          <ul className="grid gap-2">{lignes}</ul>
          {nombre > lignes.length ? <p className="text-sm text-encre-2">et {nombre - lignes.length} de plus.</p> : null}
          {lien ? (
            <Link href={lien.href} className="inline-flex min-h-11 w-fit items-center gap-1.5 font-medium text-accent underline-offset-4 hover:underline">
              {lien.libelle} <Icone nom="droite" className="size-4" />
            </Link>
          ) : null}
        </>
      )}
    </section>
  );
}

function Tuile({ href, icone, titre, detail, attention }: { href: string; icone: NomIcone; titre: string; detail: string; attention: boolean }) {
  return (
    <Link href={href} className="flex items-start gap-4 rounded-3xl bg-surface p-5 ring-1 ring-trait transition-shadow duration-300 hover:shadow-fusion">
      <span className={`grid size-12 shrink-0 place-items-center rounded-full ${attention ? "bg-attente-fond text-attente" : "bg-ok-fond text-ok"}`}>
        <Icone nom={attention ? "alerte" : icone} />
      </span>
      <span className="grid gap-0.5">
        <span className="text-lg font-semibold">{titre}</span>
        <span className="text-encre-2">{detail}</span>
      </span>
    </Link>
  );
}

function Chiffre({ terme, valeur }: { terme: string; valeur: string }) {
  return (
    <div className="rounded-2xl bg-surface px-4 py-3 ring-1 ring-trait">
      <dt className="text-sm text-encre-2">{terme}</dt>
      <dd className="mt-1 font-mono text-xl">{valeur}</dd>
    </div>
  );
}
