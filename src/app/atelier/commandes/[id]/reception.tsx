"use client";

import { useActionState, useId, useState } from "react";
import { accuserReception, type EtatAction } from "../../actions";
import { Icone } from "@/components/icone";
import { CLASSE_CHAMP } from "@/components/partenaire/formulaire-client";

type Verdict = "conforme" | "ecart";

/**
 * Réception contradictoire au comptoir : chaque article est déclaré conforme ou en écart,
 * chaque écart est décrit. C'est le transfert de responsabilité vers le pressing.
 * Le serveur relit la liste des pièces en base : celle-ci ne sert qu'à l'affichage.
 */
export function ReceptionArticles({
  commandeId,
  partenaire,
  observations,
  pieces,
}: {
  commandeId: string;
  partenaire: string;
  observations: string | null;
  pieces: { id: string; etiquette: string; libelle: string }[];
}) {
  const [etat, action, envoi] = useActionState<EtatAction, FormData>(accuserReception, null);
  const [verdicts, setVerdicts] = useState<Record<string, Verdict>>({});
  const [commentaires, setCommentaires] = useState<Record<string, string>>({});
  const ids = { aide: useId(), err: useId() };

  const faits = pieces.filter((p) => verdicts[p.id]).length;
  const ecarts = pieces.filter((p) => verdicts[p.id] === "ecart");
  const sansDescription = ecarts.filter((p) => !commentaires[p.id]?.trim()).length;
  const pret = faits === pieces.length && sansDescription === 0;
  const aide =
    faits < pieces.length
      ? `Déclarez chaque article conforme ou en écart (${pieces.length - faits} restant${pieces.length - faits > 1 ? "s" : ""}).`
      : sansDescription > 0
        ? `Décrivez chaque écart (${sansDescription} sans description).`
        : null;

  const choisir = (id: string, v: Verdict) => setVerdicts((x) => ({ ...x, [id]: v }));
  const charge = JSON.stringify({
    verdicts,
    // on n'envoie que les commentaires des écarts
    commentaires: Object.fromEntries(ecarts.map((p) => [p.id, (commentaires[p.id] ?? "").trim()])),
  });

  return (
    <section aria-labelledby="titre-reception" className="grid gap-5 lg:grid-cols-[1fr_20rem] lg:items-start">
      <div className="grid gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="titre-reception" className="text-xl font-semibold tracking-tight">
            Vérifier les articles avec {partenaire}
          </h2>
          <button
            type="button"
            onClick={() => setVerdicts(Object.fromEntries(pieces.map((p) => [p.id, verdicts[p.id] ?? "conforme"])))}
            className="inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-sm font-semibold ring-1 ring-trait hover:bg-coque"
          >
            <Icone nom="check" className="size-4" /> Marquer les autres conformes
          </button>
        </div>
        {observations ? (
          <p className="rounded-2xl bg-creux px-4 py-3 text-[0.9375rem] ring-1 ring-trait">
            <span className="font-medium">Noté par le partenaire à la prise :</span> {observations}
          </p>
        ) : null}

        <ul className="grid gap-2">
          {pieces.map((p) => {
            const v = verdicts[p.id];
            const idCom = `com-${p.id}`;
            return (
              <li
                key={p.id}
                className={`rounded-2xl p-4 ring-1 ${v === "conforme" ? "bg-ok-fond ring-ok" : v === "ecart" ? "bg-attente-fond ring-attente" : "bg-surface ring-trait"}`}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p>
                    <span className="font-medium">{p.libelle}</span> <span className="font-mono text-sm text-encre-2">{p.etiquette}</span>
                  </p>
                  <div role="group" aria-label={`${p.libelle} ${p.etiquette}`} className="flex gap-2">
                    <button
                      type="button"
                      aria-pressed={v === "conforme"}
                      onClick={() => choisir(p.id, "conforme")}
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-surface px-4 text-sm font-semibold ring-1 ring-trait aria-pressed:bg-ok aria-pressed:text-surface aria-pressed:ring-ok"
                    >
                      <Icone nom="check" className="size-4" /> Conforme
                    </button>
                    <button
                      type="button"
                      aria-pressed={v === "ecart"}
                      onClick={() => choisir(p.id, "ecart")}
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-surface px-4 text-sm font-semibold ring-1 ring-trait aria-pressed:bg-attente aria-pressed:text-surface aria-pressed:ring-attente"
                    >
                      <Icone nom="alerte" className="size-4" /> Écart
                    </button>
                  </div>
                </div>
                {v === "ecart" ? (
                  <div className="mt-3 grid gap-1.5">
                    <label htmlFor={idCom} className="font-medium">
                      Ce que vous constatez <span className="text-sm font-normal text-encre-2">(obligatoire)</span>
                    </label>
                    <textarea
                      id={idCom}
                      rows={2}
                      maxLength={500}
                      value={commentaires[p.id] ?? ""}
                      onChange={(e) => setCommentaires((x) => ({ ...x, [p.id]: e.target.value }))}
                      placeholder="Tache, bouton manquant, accroc, article absent…"
                      aria-invalid={!commentaires[p.id]?.trim() || undefined}
                      className={`${CLASSE_CHAMP} py-3`}
                    />
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      </div>

      <div className="grid gap-3 lg:sticky lg:top-28">
        <div className="rounded-2xl bg-creux p-4 text-[0.9375rem] ring-1 ring-trait">
          <p className="font-medium">Pourquoi cette étape</p>
          <p className="mt-1 text-encre-2">
            Avant cette validation, les articles sont sous la responsabilité du partenaire. Après, sous celle du pressing. Chaque écart reste attaché à
            la commande et visible du partenaire.
          </p>
        </div>
        <dl className="grid grid-cols-2 gap-2">
          <div className="rounded-2xl bg-surface p-3 ring-1 ring-trait">
            <dt className="text-sm text-encre-2">Vérifiés</dt>
            <dd className="font-mono text-lg">
              {faits} / {pieces.length}
            </dd>
          </div>
          <div className="rounded-2xl bg-surface p-3 ring-1 ring-trait">
            <dt className="text-sm text-encre-2">Écarts</dt>
            <dd className={`font-mono text-lg ${ecarts.length ? "text-attente" : ""}`}>{ecarts.length}</dd>
          </div>
        </dl>

        {etat && !etat.ok ? (
          <p id={ids.err} role="alert" className="flex items-start gap-2 rounded-2xl bg-alerte-fond px-4 py-3 text-alerte">
            <Icone nom="alerte" className="mt-0.5 size-5" />
            <span>{etat.message}</span>
          </p>
        ) : null}

        <form
          action={action}
          onSubmit={(e) => {
            if (!pret) e.preventDefault();
          }}
        >
          <input type="hidden" name="commandeId" value={commandeId} />
          <input type="hidden" name="controle" value={charge} />
          <button
            type="submit"
            disabled={envoi}
            aria-disabled={!pret}
            aria-describedby={[aide ? ids.aide : null, etat && !etat.ok ? ids.err : null].filter(Boolean).join(" ") || undefined}
            className="inline-flex min-h-[52px] w-full items-center justify-between rounded-full bg-accent py-1.5 pr-1.5 pl-6 font-semibold text-sur-accent disabled:opacity-60 aria-disabled:opacity-50"
          >
            {envoi ? "Enregistrement…" : "Accuser réception"}
            <span className="grid size-10 place-items-center rounded-full bg-sur-accent/15">
              <Icone nom="check" />
            </span>
          </button>
        </form>
        <p id={ids.aide} aria-live="polite" className="text-center text-sm text-encre-2">
          {aide}
        </p>
      </div>
    </section>
  );
}
