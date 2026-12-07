"use client";

import { useActionState, useId, useState } from "react";
import { agirSurCommande, type EtatAction } from "../../actions";
import { Icone } from "@/components/icone";
import { CLASSE_CHAMP } from "@/components/partenaire/formulaire-client";
import { formaterFCFA } from "@/domain/montants";
import type { StatutCommande } from "@/domain/commande/machine";

function Message({ etat, id }: { etat: EtatAction; id: string }) {
  return (
    <div id={id} role={etat && !etat.ok ? "alert" : "status"} aria-live={etat && !etat.ok ? "assertive" : "polite"} className="empty:hidden">
      {etat ? (
        <p className={`flex items-start gap-2 rounded-2xl px-4 py-3 ${etat.ok ? "bg-ok-fond text-ok" : "bg-alerte-fond text-alerte"}`}>
          <Icone nom={etat.ok ? "check" : "alerte"} className="mt-0.5 size-5" />
          <span>{etat.message}</span>
        </p>
      ) : null}
    </div>
  );
}

const BOUTON =
  "inline-flex min-h-[52px] w-full items-center justify-between rounded-full py-1.5 pr-1.5 pl-6 font-semibold disabled:opacity-60 aria-disabled:opacity-50";

/** Ce que le partenaire peut faire selon l'état de la commande. */
export function ActionsCommande({
  commandeId,
  statut,
  pieces,
  montantClient,
}: {
  commandeId: string;
  statut: StatutCommande;
  pieces: { id: string; etiquette: string; libelle: string }[];
  montantClient: number;
}) {
  const [etat, action, envoi] = useActionState<EtatAction, FormData>(agirSurCommande, null);
  const ids = { msg: useId(), motif: useId(), compte: useId() };
  const [coches, setCoches] = useState<Record<string, boolean>>({});
  const [annulation, setAnnulation] = useState(false);

  // après une action réussie, la page est rechargée côté serveur : seul le message reste à afficher
  if (statut === "transmise") {
    return (
      <section aria-labelledby="titre-actions" className="grid gap-3">
        <h2 id="titre-actions" className="text-lg font-semibold">
          Prochaine étape
        </h2>
        <p className="text-encre-2">Déposez les articles au pressing : le blanchisseur les vérifiera un par un avec vous.</p>
        <button
          type="button"
          onClick={() => setAnnulation((v) => !v)}
          aria-expanded={annulation}
          className="inline-flex min-h-12 w-fit items-center gap-2 rounded-full px-5 font-medium text-alerte ring-1 ring-trait hover:bg-alerte-fond"
        >
          <Icone nom="moins" /> Annuler la commande
        </button>
        {annulation ? (
          <form action={action} className="grid gap-3 rounded-3xl bg-creux p-5 ring-1 ring-trait">
            <input type="hidden" name="commandeId" value={commandeId} />
            <input type="hidden" name="type" value="annuler" />
            <label htmlFor={ids.motif} className="font-medium">
              Raison de l&apos;annulation <span className="text-sm font-normal text-encre-2">(obligatoire)</span>
            </label>
            <textarea id={ids.motif} name="motif" rows={2} maxLength={500} required className={`${CLASSE_CHAMP} py-3`} aria-describedby={ids.msg} />
            <Message etat={etat} id={ids.msg} />
            <button type="submit" disabled={envoi} className={`${BOUTON} bg-alerte text-surface`}>
              {envoi ? "Annulation…" : "Confirmer l'annulation"}
              <span className="grid size-10 place-items-center rounded-full bg-surface/15">
                <Icone nom="check" />
              </span>
            </button>
          </form>
        ) : (
          <Message etat={etat} id={ids.msg} />
        )}
      </section>
    );
  }

  if (statut === "prete") {
    const nb = pieces.filter((p) => coches[p.id]).length;
    const tout = nb === pieces.length && pieces.length > 0;
    return (
      <section aria-labelledby="titre-actions">
        <h2 id="titre-actions" className="text-lg font-semibold">
          Récupérer la commande au pressing
        </h2>
        <p className="mt-1 text-encre-2">
          Vérifiez chaque article avant de partir : après confirmation, ils sont sous votre responsabilité.
        </p>
        <form action={action} className="mt-4 grid gap-3">
          <input type="hidden" name="commandeId" value={commandeId} />
          <input type="hidden" name="type" value="recuperer" />
          <fieldset className="grid gap-2">
            <legend className="sr-only">Articles à vérifier</legend>
            {pieces.map((p) => (
              <label key={p.id} className="flex min-h-14 cursor-pointer items-center gap-3 rounded-2xl bg-surface px-4 ring-1 ring-trait has-[:checked]:bg-ok-fond has-[:checked]:ring-ok">
                <input
                  type="checkbox"
                  name="piece"
                  value={p.id}
                  checked={!!coches[p.id]}
                  onChange={(e) => setCoches((c) => ({ ...c, [p.id]: e.target.checked }))}
                  className="size-6 accent-[var(--ok)]"
                />
                <span className="flex-1">{p.libelle}</span>
                <span className="font-mono text-sm text-encre-2">{p.etiquette}</span>
              </label>
            ))}
          </fieldset>
          <p id={ids.compte} className="text-sm text-encre-2" aria-live="polite">
            {nb} sur {pieces.length} vérifié{nb > 1 ? "s" : ""}
          </p>
          <Message etat={etat} id={ids.msg} />
          <button
            type="submit"
            disabled={envoi}
            aria-disabled={!tout}
            onClick={(e) => {
              if (!tout) e.preventDefault();
            }}
            aria-describedby={ids.compte}
            className={`${BOUTON} bg-accent text-sur-accent`}
          >
            {envoi ? "Confirmation…" : "Confirmer la récupération"}
            <span className="grid size-10 place-items-center rounded-full bg-sur-accent/15">
              <Icone nom="check" />
            </span>
          </button>
          <p className="flex items-start gap-2 text-sm text-encre-2">
            <Icone nom="alerte" className="mt-0.5 size-4" />
            Un article manque ou est abîmé ? Ne confirmez pas : signalez-le au blanchisseur, qui déclarera l&apos;incident.
          </p>
        </form>
      </section>
    );
  }

  if (statut === "remise_partenaire") {
    return (
      <section aria-labelledby="titre-actions" className="grid gap-3">
        <h2 id="titre-actions" className="text-lg font-semibold">
          Remise au client
        </h2>
        <div className="flex items-center justify-between rounded-2xl bg-surface p-4 ring-1 ring-trait">
          <span>Montant à encaisser auprès du client</span>
          <span className="font-mono text-lg">{formaterFCFA(montantClient)}</span>
        </div>
        <form action={action} className="grid gap-3">
          <input type="hidden" name="commandeId" value={commandeId} />
          <input type="hidden" name="type" value="remettre_client" />
          <Message etat={etat} id={ids.msg} />
          <button type="submit" disabled={envoi} className={`${BOUTON} bg-accent text-sur-accent`}>
            {envoi ? "Confirmation…" : "J'ai remis la commande au client"}
            <span className="grid size-10 place-items-center rounded-full bg-sur-accent/15">
              <Icone nom="check" />
            </span>
          </button>
        </form>
      </section>
    );
  }

  return <Message etat={etat} id={ids.msg} />;
}
