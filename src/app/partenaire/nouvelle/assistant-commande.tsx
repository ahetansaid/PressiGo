"use client";

import Link from "next/link";
import { useActionState, useEffect, useId, useMemo, useRef, useState } from "react";
import { enregistrerCommande, type EtatCommande } from "../actions";
import { Icone } from "@/components/icone";
import { CLASSE_CHAMP, FormulaireClient } from "@/components/partenaire/formulaire-client";
import { ajouterJours, formaterJour } from "@/domain/dates";
import { HORIZON_MAX_JOURS, MAX_QUANTITE_PAR_ARTICLE } from "@/domain/commande/prise";
import { calculerMontants, formaterFCFA } from "@/domain/montants";
import { formaterTelephone } from "@/domain/telephone";
import type { ArticleProposé, ResumeClient } from "@/lib/services/lectures-partenaire";

type Client = Pick<ResumeClient, "id" | "nom" | "telephone" | "quartier">;
const ETAPES = ["Client", "Articles", "Date", "Récapitulatif"] as const;

/**
 * Prise de commande en 4 étapes (prototype p-nouvelle).
 * Les totaux affichés ici sont indicatifs : le serveur recalcule tout à partir du catalogue.
 */
export function AssistantCommande({
  clients: clientsInitiaux,
  catalogue,
  aujourdHui,
  dateConseillee,
}: {
  clients: Client[];
  catalogue: ArticleProposé[];
  aujourdHui: string;
  dateConseillee: string;
}) {
  const [etape, setEtape] = useState(0);
  const [clients, setClients] = useState(clientsInitiaux);
  const [clientId, setClientId] = useState<string | null>(null);
  const [recherche, setRecherche] = useState("");
  const [nouveauClient, setNouveauClient] = useState(clientsInitiaux.length === 0);
  const [quantites, setQuantites] = useState<Record<string, number>>({});
  const [observations, setObservations] = useState("");
  const [datePromise, setDatePromise] = useState(dateConseillee);
  const [etat, envoyer, envoi] = useActionState<EtatCommande, FormData>(enregistrerCommande, null);

  const titreRef = useRef<HTMLHeadingElement>(null);
  const premierRendu = useRef(true);
  const ids = { recherche: useId(), obs: useId(), obsAide: useId(), date: useId(), dateAide: useId(), err: useId() };

  // à chaque changement d'étape, le focus va sur le titre de l'étape (lecteurs d'écran, clavier)
  useEffect(() => {
    if (premierRendu.current) {
      premierRendu.current = false;
      return;
    }
    titreRef.current?.focus();
  }, [etape]);

  const client = clients.find((c) => c.id === clientId) ?? null;
  const lignes = catalogue.filter((a) => (quantites[a.id] ?? 0) > 0);
  const totaux = useMemo(
    () =>
      calculerMontants(
        lignes.map((a) => ({ quantite: quantites[a.id], prixClientUnitaire: a.prixClient, prixPressingUnitaire: a.prixPressing })),
      ),
    [lignes, quantites],
  );
  const dateMax = ajouterJours(aujourdHui, HORIZON_MAX_JOURS);
  const dateValide = /^\d{4}-\d{2}-\d{2}$/.test(datePromise) && datePromise >= aujourdHui && datePromise <= dateMax;

  const peutContinuer = [client !== null, totaux.articles > 0, dateValide, true][etape];
  const aideBloquante = ["Choisissez un client pour continuer.", "Ajoutez au moins un article.", "Choisissez une date valide.", ""][etape];

  const filtres = clients.filter((c) => `${c.nom} ${c.quartier ?? ""} ${c.telephone}`.toLowerCase().includes(recherche.trim().toLowerCase()));

  function changerQuantite(id: string, delta: number) {
    setQuantites((q) => ({ ...q, [id]: Math.min(MAX_QUANTITE_PAR_ARTICLE, Math.max(0, (q[id] ?? 0) + delta)) }));
  }

  const charge = JSON.stringify({
    clientId,
    articles: lignes.map((a) => ({ articleId: a.id, quantite: quantites[a.id] })),
    observations,
    datePromise,
  });

  return (
    <div className="mx-auto max-w-2xl">
      <div className="flex items-center gap-3">
        {etape > 0 ? (
          <button
            type="button"
            onClick={() => setEtape((e) => e - 1)}
            aria-label="Étape précédente"
            className="grid size-11 place-items-center rounded-full ring-1 ring-trait hover:bg-coque"
          >
            <Icone nom="gauche" />
          </button>
        ) : (
          <Link href="/partenaire" aria-label="Retour aux commandes" className="grid size-11 place-items-center rounded-full ring-1 ring-trait hover:bg-coque">
            <Icone nom="gauche" />
          </Link>
        )}
        <h1 className="flex-1 text-2xl font-semibold tracking-tight">Nouvelle commande</h1>
        <span className="font-mono text-sm text-encre-2">{etape + 1}/4</span>
      </div>

      <ol className="mt-5 grid grid-cols-4 gap-2" aria-label="Étapes de la prise de commande">
        {ETAPES.map((nom, i) => (
          <li key={nom} aria-current={i === etape ? "step" : undefined} className="text-sm">
            <span className={`block h-1.5 rounded-full ${i < etape ? "bg-ok" : i === etape ? "bg-accent" : "bg-trait"}`} aria-hidden="true" />
            <span className={`mt-1.5 block ${i === etape ? "font-semibold text-encre" : "text-encre-2"}`}>
              {nom}
              {i < etape ? <span className="sr-only"> (terminée)</span> : null}
            </span>
          </li>
        ))}
      </ol>

      <section className="mt-8" aria-labelledby="titre-etape">
        <h2 id="titre-etape" ref={titreRef} tabIndex={-1} className="text-xl font-semibold tracking-tight focus:outline-none">
          {["Pour quel client ?", "Quels articles ?", "Quand rendre la commande ?", "Vérifiez avant de transmettre"][etape]}
        </h2>

        {/* ---------- 1. client ---------- */}
        {etape === 0 ? (
          <div className="mt-4 grid gap-4">
            {clients.length > 0 ? (
              <>
                <div className="grid gap-1.5">
                  <label htmlFor={ids.recherche} className="font-medium">
                    Rechercher dans votre carnet
                  </label>
                  <input
                    id={ids.recherche}
                    type="search"
                    value={recherche}
                    onChange={(e) => setRecherche(e.target.value)}
                    placeholder="Nom, quartier ou téléphone"
                    className={CLASSE_CHAMP}
                  />
                </div>
                <div role="group" aria-label="Clients" className="grid gap-2">
                  {filtres.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setClientId(c.id)}
                      aria-pressed={clientId === c.id}
                      className={`flex min-h-14 items-center gap-3 rounded-2xl px-4 py-3 text-left ring-1 transition-colors ${
                        clientId === c.id ? "bg-accent-doux ring-2 ring-accent" : "bg-surface ring-trait hover:bg-coque"
                      }`}
                    >
                      <Icone nom="personne" className="size-6 text-encre-2" />
                      <span className="flex-1">
                        <span className="block font-medium">{c.nom}</span>
                        <span className="block text-sm text-encre-2">
                          {c.quartier ? `${c.quartier} · ` : ""}
                          <span className="font-mono">{formaterTelephone(c.telephone)}</span>
                        </span>
                      </span>
                      {clientId === c.id ? <Icone nom="check" className="text-accent" /> : null}
                    </button>
                  ))}
                  {filtres.length === 0 ? <p className="text-encre-2">Aucun client ne correspond à « {recherche} ».</p> : null}
                </div>
              </>
            ) : (
              <p className="text-encre-2">Votre carnet est vide : ajoutez votre premier client.</p>
            )}

            <button
              type="button"
              onClick={() => setNouveauClient((v) => !v)}
              aria-expanded={nouveauClient}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full font-semibold ring-1 ring-trait hover:bg-coque"
            >
              <Icone nom={nouveauClient ? "moins" : "plus"} />
              Nouveau client
            </button>
            {nouveauClient ? (
              <div className="rounded-3xl bg-creux p-5 ring-1 ring-trait">
                <FormulaireClient
                  onCree={(c) => {
                    setClients((liste) => [...liste, c].sort((a, b) => a.nom.localeCompare(b.nom, "fr")));
                    setClientId(c.id);
                    setNouveauClient(false);
                  }}
                />
              </div>
            ) : null}
          </div>
        ) : null}

        {/* ---------- 2. articles ---------- */}
        {etape === 1 ? (
          <div className="mt-4 grid gap-5">
            {catalogue.length === 0 ? (
              <p className="rounded-2xl bg-attente-fond px-4 py-3 text-attente">
                Le catalogue du pressing est vide. Demandez à l&apos;administrateur d&apos;ajouter des articles.
              </p>
            ) : (
              <ul className="grid gap-2 sm:grid-cols-2">
                {catalogue.map((a) => {
                  const q = quantites[a.id] ?? 0;
                  return (
                    <li key={a.id} className={`rounded-2xl p-4 ring-1 ${q ? "bg-accent-doux ring-accent" : "bg-surface ring-trait"}`}>
                      <p className="font-medium">{a.nom}</p>
                      <p className="text-sm text-encre-2">
                        {formaterFCFA(a.prixClient)} · votre marge {formaterFCFA(a.prixClient - a.prixPressing)}
                      </p>
                      <div className="mt-3 flex items-center justify-between">
                        <button
                          type="button"
                          onClick={() => changerQuantite(a.id, -1)}
                          disabled={q === 0}
                          aria-label={`Retirer une pièce : ${a.nom}`}
                          className="grid size-11 place-items-center rounded-full bg-surface ring-1 ring-trait disabled:opacity-40"
                        >
                          <Icone nom="moins" />
                        </button>
                        <output aria-live="polite" aria-label={`Quantité ${a.nom}`} className="font-mono text-xl">
                          {q}
                        </output>
                        <button
                          type="button"
                          onClick={() => changerQuantite(a.id, 1)}
                          disabled={q >= MAX_QUANTITE_PAR_ARTICLE}
                          aria-label={`Ajouter une pièce : ${a.nom}`}
                          className="grid size-11 place-items-center rounded-full bg-surface ring-1 ring-trait disabled:opacity-40"
                        >
                          <Icone nom="plus" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}

            <div className="grid gap-1.5">
              <label htmlFor={ids.obs} className="font-medium">
                État constaté et remarques <span className="text-sm font-normal text-encre-2">(facultatif)</span>
              </label>
              <span id={ids.obsAide} className="text-sm text-encre-2">
                Tache, bouton manquant, article délicat… Ces notes vous protègent en cas de litige.
              </span>
              <textarea
                id={ids.obs}
                value={observations}
                onChange={(e) => setObservations(e.target.value)}
                maxLength={1000}
                rows={3}
                aria-describedby={ids.obsAide}
                className={`${CLASSE_CHAMP} py-3`}
              />
            </div>
            <Totaux client={totaux.client} pressing={totaux.pressing} marge={totaux.marge} />
          </div>
        ) : null}

        {/* ---------- 3. date ---------- */}
        {etape === 2 ? (
          <div className="mt-4 grid gap-3">
            <label htmlFor={ids.date} className="font-medium">
              Date de restitution promise au client <span className="text-sm font-normal text-encre-2">(obligatoire)</span>
            </label>
            <span id={ids.dateAide} className="text-sm text-encre-2">
              Date conseillée selon le délai du pressing : {formaterJour(dateConseillee)}.
            </span>
            <input
              id={ids.date}
              type="date"
              value={datePromise}
              min={aujourdHui}
              max={dateMax}
              onChange={(e) => setDatePromise(e.target.value)}
              aria-describedby={ids.dateAide}
              aria-invalid={!dateValide || undefined}
              className={`${CLASSE_CHAMP} max-w-xs`}
            />
            {datePromise !== dateConseillee ? (
              <button type="button" onClick={() => setDatePromise(dateConseillee)} className="w-fit text-accent underline underline-offset-4">
                Revenir à la date conseillée
              </button>
            ) : null}
          </div>
        ) : null}

        {/* ---------- 4. récapitulatif ---------- */}
        {etape === 3 && client ? (
          <div className="mt-4 grid gap-3">
            <div className="rounded-2xl bg-surface p-4 ring-1 ring-trait">
              <p className="text-sm text-encre-2">Client</p>
              <p className="font-medium">
                {client.nom}
                {client.quartier ? <span className="font-normal text-encre-2"> · {client.quartier}</span> : null}
              </p>
            </div>
            <div className="rounded-2xl bg-surface p-4 ring-1 ring-trait">
              <p className="text-sm text-encre-2">Articles · {totaux.articles}</p>
              <ul className="mt-1 grid gap-1">
                {lignes.map((a) => (
                  <li key={a.id} className="flex justify-between gap-3">
                    <span>
                      {quantites[a.id]} × {a.nom}
                    </span>
                    <span className="font-mono">{formaterFCFA(quantites[a.id] * a.prixClient)}</span>
                  </li>
                ))}
              </ul>
              {observations.trim() ? <p className="mt-2 text-sm text-encre-2">Remarques : {observations.trim()}</p> : null}
            </div>
            <div className="flex justify-between rounded-2xl bg-surface p-4 ring-1 ring-trait">
              <span>Restitution promise</span>
              <span className="font-medium">{formaterJour(datePromise)}</span>
            </div>
            <Totaux client={totaux.client} pressing={totaux.pressing} marge={totaux.marge} />
          </div>
        ) : null}
      </section>

      <div className="mt-8">
        {etat ? (
          <div id={ids.err} role="alert" className="mb-4 flex items-start gap-2 rounded-2xl bg-alerte-fond px-4 py-3 text-alerte">
            <Icone nom="alerte" className="mt-0.5 size-5" />
            <span>{etat.message}</span>
          </div>
        ) : null}

        {etape < 3 ? (
          <>
            <button
              type="button"
              onClick={() => peutContinuer && setEtape((e) => e + 1)}
              aria-disabled={!peutContinuer}
              className="inline-flex min-h-[52px] w-full items-center justify-between rounded-full bg-accent py-1.5 pr-1.5 pl-6 font-semibold text-sur-accent aria-disabled:opacity-50"
            >
              Continuer
              <span className="grid size-10 place-items-center rounded-full bg-sur-accent/15">
                <Icone nom="droite" />
              </span>
            </button>
            {!peutContinuer ? <p className="mt-2 text-center text-sm text-encre-2">{aideBloquante}</p> : null}
          </>
        ) : (
          <form action={envoyer}>
            <input type="hidden" name="commande" value={charge} />
            <button
              type="submit"
              disabled={envoi}
              aria-describedby={etat ? ids.err : undefined}
              className="inline-flex min-h-[52px] w-full items-center justify-between rounded-full bg-accent py-1.5 pr-1.5 pl-6 font-semibold text-sur-accent disabled:opacity-60"
            >
              {envoi ? "Transmission en cours…" : "Valider et transmettre au pressing"}
              <span className="grid size-10 place-items-center rounded-full bg-sur-accent/15">
                <Icone nom="check" />
              </span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

function Totaux({ client, pressing, marge }: { client: number; pressing: number; marge: number }) {
  return (
    <dl className="grid grid-cols-3 gap-2" aria-live="polite">
      <div className="rounded-2xl bg-creux p-3 ring-1 ring-trait">
        <dt className="text-sm text-encre-2">Total client</dt>
        <dd className="font-mono text-lg">{formaterFCFA(client)}</dd>
      </div>
      <div className="rounded-2xl bg-creux p-3 ring-1 ring-trait">
        <dt className="text-sm text-encre-2">Dû au pressing</dt>
        <dd className="font-mono text-lg">{formaterFCFA(pressing)}</dd>
      </div>
      <div className="rounded-2xl bg-accent-doux p-3">
        <dt className="text-sm text-encre-2">Votre marge</dt>
        <dd className="font-mono text-lg text-accent">{formaterFCFA(marge)}</dd>
      </div>
    </dl>
  );
}
