"use client";

import { startTransition, useActionState, useEffect, useId, useRef, useState } from "react";
import { enregistrerIncident, type EtatIncident } from "../../actions";
import { Icone } from "@/components/icone";
import { CLASSE_CHAMP } from "@/components/partenaire/formulaire-client";
import { LIBELLE_ETAPE } from "@/components/partenaire/etat-commande";
import { LIBELLE_TYPE_INCIDENT, TYPES_INCIDENT } from "@/domain/incident";
import type { CommandeDeclarable } from "@/lib/services/lectures-atelier";

/**
 * Réduit la photo dans le navigateur (1600 px max, JPEG) : envoi léger sur une connexion mobile,
 * et métadonnées retirées (position GPS comprise) par le réencodage. En cas d'échec, le fichier
 * d'origine part tel quel ; le serveur le vérifie de toute façon.
 */
async function reduire(fichier: File): Promise<Blob> {
  try {
    const image = await createImageBitmap(fichier, { imageOrientation: "from-image" });
    const ratio = Math.min(1, 1600 / Math.max(image.width, image.height));
    const toile = document.createElement("canvas");
    toile.width = Math.round(image.width * ratio);
    toile.height = Math.round(image.height * ratio);
    toile.getContext("2d")?.drawImage(image, 0, 0, toile.width, toile.height);
    image.close();
    const blob = await new Promise<Blob | null>((r) => toile.toBlob(r, "image/jpeg", 0.82));
    return blob ?? fichier;
  } catch {
    return fichier;
  }
}

export function FormulaireIncident({
  commandes,
  commandeInitiale,
  declarant,
}: {
  commandes: CommandeDeclarable[];
  commandeInitiale: string | null;
  declarant: string;
}) {
  const [etat, action, envoi] = useActionState<EtatIncident, FormData>(enregistrerIncident, null);
  const [commandeId, setCommandeId] = useState(commandes.some((c) => c.id === commandeInitiale) ? commandeInitiale! : "");
  const [pieceId, setPieceId] = useState("");
  const [photo, setPhoto] = useState<{ fichier: File; apercu: string } | null>(null);
  const [preparation, setPreparation] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const ids = { commande: useId(), piece: useId(), type: useId(), desc: useId(), photo: useId(), photoAide: useId(), err: useId() };

  const commande = commandes.find((c) => c.id === commandeId) ?? null;
  const erreur = etat && !etat.ok ? etat : null;
  const invalide = (champ: string) => (erreur?.champ === champ ? true : undefined);

  // le champ fautif reçoit le focus ; sans champ désigné, le message d'erreur
  useEffect(() => {
    if (!erreur) return;
    const nom = erreur.champ === "type" ? "type" : erreur.champ;
    const champ = nom ? formRef.current?.elements.namedItem(nom) : null;
    if (champ instanceof HTMLElement) champ.focus();
    else if (champ instanceof RadioNodeList) (champ[0] as HTMLElement | undefined)?.focus();
    else document.getElementById(ids.err)?.focus();
  }, [erreur, ids.err]);

  // libère l'aperçu de la photo précédente
  useEffect(() => () => (photo ? URL.revokeObjectURL(photo.apercu) : undefined), [photo]);

  if (commandes.length === 0) {
    return (
      <p className="rounded-2xl bg-creux px-5 py-4 text-encre-2 ring-1 ring-trait">
        Aucune commande n&apos;est au pressing en ce moment. Un incident se déclare entre la réception et la récupération par le partenaire.
      </p>
    );
  }

  return (
    <form
      ref={formRef}
      noValidate
      className="grid gap-6 lg:grid-cols-2"
      onSubmit={async (e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        fd.delete("photo");
        if (photo) {
          setPreparation(true);
          fd.set("photo", await reduire(photo.fichier), "photo.jpg");
          setPreparation(false);
        }
        startTransition(() => action(fd));
      }}
    >
      <div className="grid content-start gap-5">
        <div className="grid gap-1.5">
          <label htmlFor={ids.commande} className="font-medium">
            Commande <span className="text-sm font-normal text-encre-2">(obligatoire)</span>
          </label>
          <select
            id={ids.commande}
            name="commandeId"
            value={commandeId}
            onChange={(e) => {
              setCommandeId(e.target.value);
              setPieceId("");
            }}
            aria-invalid={invalide("commandeId")}
            aria-describedby={invalide("commandeId") ? ids.err : undefined}
            className={CLASSE_CHAMP}
          >
            <option value="">Choisissez une commande</option>
            {commandes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.numero} · {c.partenaire}
              </option>
            ))}
          </select>
        </div>

        <div className="grid gap-1.5">
          <label htmlFor={ids.piece} className="font-medium">
            Article concerné
          </label>
          <select
            id={ids.piece}
            name="pieceId"
            value={pieceId}
            onChange={(e) => setPieceId(e.target.value)}
            disabled={!commande}
            aria-invalid={invalide("pieceId")}
            aria-describedby={invalide("pieceId") ? ids.err : undefined}
            className={`${CLASSE_CHAMP} disabled:opacity-60`}
          >
            <option value="">Toute la commande</option>
            {commande?.pieces.map((p) => (
              <option key={p.id} value={p.id}>
                {p.libelle} · {p.etiquette}
              </option>
            ))}
          </select>
        </div>

        <fieldset className="grid gap-2" aria-describedby={invalide("type") ? ids.err : undefined}>
          <legend className="mb-1.5 font-medium">
            Type d&apos;incident <span className="text-sm font-normal text-encre-2">(obligatoire)</span>
          </legend>
          <div className="flex flex-wrap gap-2">
            {TYPES_INCIDENT.map((t) => (
              <label
                key={t}
                className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full bg-surface px-4 ring-1 ring-trait has-[:checked]:bg-accent-doux has-[:checked]:ring-2 has-[:checked]:ring-accent has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent"
              >
                <input type="radio" name="type" value={t} defaultChecked={erreur?.valeurs.type === t} className="size-4 accent-[var(--accent)]" />
                {LIBELLE_TYPE_INCIDENT[t]}
              </label>
            ))}
          </div>
        </fieldset>

        <div className="grid gap-1.5">
          <label htmlFor={ids.desc} className="font-medium">
            Ce que vous constatez <span className="text-sm font-normal text-encre-2">(obligatoire)</span>
          </label>
          <textarea
            id={ids.desc}
            name="description"
            rows={4}
            maxLength={1000}
            defaultValue={erreur?.valeurs.description}
            placeholder="Auréole jaune sur le devant, apparue après le lavage. Le tissu n'est pas abîmé."
            aria-invalid={invalide("description")}
            aria-describedby={invalide("description") ? ids.err : undefined}
            className={`${CLASSE_CHAMP} py-3`}
          />
        </div>
      </div>

      <div className="grid content-start gap-5">
        <div className="grid gap-1.5">
          <label htmlFor={ids.photo} className="font-medium">
            Photo de l&apos;article <span className="text-sm font-normal text-encre-2">(facultatif)</span>
          </label>
          <span id={ids.photoAide} className="text-sm text-encre-2">
            Utile en cas de désaccord. Photo JPEG, PNG ou WebP.
          </span>
          <input
            id={ids.photo}
            name="photo"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            capture="environment"
            onChange={(e) => {
              const f = e.target.files?.[0];
              setPhoto(f ? { fichier: f, apercu: URL.createObjectURL(f) } : null);
            }}
            aria-invalid={invalide("photo")}
            aria-describedby={[ids.photoAide, invalide("photo") ? ids.err : null].filter(Boolean).join(" ")}
            className="min-h-12 rounded-2xl bg-surface p-2 text-base ring-1 ring-trait file:mr-3 file:min-h-10 file:rounded-full file:border-0 file:bg-coque file:px-4 file:font-semibold file:text-encre"
          />
          {photo ? (
            // eslint-disable-next-line @next/next/no-img-element -- aperçu local (blob:), jamais envoyé tel quel
            <img src={photo.apercu} alt="Aperçu de la photo choisie" className="mt-2 max-h-48 w-fit rounded-2xl object-contain ring-1 ring-trait" />
          ) : null}
        </div>

        <div className="rounded-2xl bg-creux p-4 text-[0.9375rem] ring-1 ring-trait">
          <p className="font-medium">Rattachement automatique</p>
          <dl className="mt-2 grid gap-1.5">
            <div className="flex justify-between gap-3">
              <dt className="text-encre-2">Moment du constat</dt>
              <dd className="font-medium">
                {!commande ? "—" : commande.etape ? `${LIBELLE_ETAPE[commande.etape]}` : "Après le rangement (commande prête)"}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-encre-2">Signalé par</dt>
              <dd className="font-medium">{declarant}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-encre-2">Statut</dt>
              <dd className="font-medium">Déclaré</dd>
            </div>
          </dl>
          <p className="mt-2 text-sm text-encre-2">Le partenaire est prévenu dès l&apos;enregistrement.</p>
        </div>

        {erreur ? (
          <p id={ids.err} role="alert" tabIndex={-1} className="flex items-start gap-2 rounded-2xl bg-alerte-fond px-4 py-3 text-alerte">
            <Icone nom="alerte" className="mt-0.5 size-5" />
            <span>{erreur.message}</span>
          </p>
        ) : null}

        <button
          type="submit"
          disabled={envoi || preparation}
          className="inline-flex min-h-[52px] w-full items-center justify-between rounded-full bg-accent py-1.5 pr-1.5 pl-6 font-semibold text-sur-accent disabled:opacity-60"
        >
          {preparation ? "Préparation de la photo…" : envoi ? "Enregistrement…" : "Enregistrer l'incident"}
          <span className="grid size-10 place-items-center rounded-full bg-sur-accent/15">
            <Icone nom="check" />
          </span>
        </button>
      </div>
    </form>
  );
}
