"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useId, useRef, useState } from "react";
import { authClient } from "@/lib/auth-client";
import { ESPACE_PAR_ROLE, estRole, peutOuvrir } from "@/domain/roles";
import { normaliserTelephone } from "@/domain/telephone";
import { Icone } from "../icone";

/** Messages en langage clair : jamais de code d'erreur brut à l'écran. */
function messageErreur(status: number | undefined, code: string | undefined): string {
  if (status === 429) return "Trop de tentatives. Patientez une minute avant de réessayer.";
  // Le hook de src/lib/auth.ts refuse la session d'un compte suspendu, APRÈS vérification du mot de passe :
  // ce message ne révèle donc rien à qui ne connaît pas le mot de passe.
  if (code === "FAILED_TO_CREATE_SESSION") return "Ce compte est suspendu. Contactez l'administrateur du pressing.";
  if (code === "INVALID_PHONE_NUMBER_OR_PASSWORD" || status === 401) return "Numéro ou mot de passe incorrect. Vérifiez votre saisie et réessayez.";
  return "La connexion n'a pas abouti. Vérifiez votre connexion internet et réessayez.";
}

export function FormulaireConnexion() {
  const router = useRouter();
  const params = useSearchParams();
  const ids = { tel: useId(), mdp: useId(), err: useId() };
  const refTel = useRef<HTMLInputElement>(null);
  const refMdp = useRef<HTMLInputElement>(null);

  const [erreur, setErreur] = useState<string | null>(params.get("refus") ? "Votre compte n'a pas accès à cet espace." : null);
  const [champEnErreur, setChampEnErreur] = useState<"tel" | "mdp" | null>(null);
  const [visible, setVisible] = useState(false);
  const [envoi, setEnvoi] = useState(false);

  async function soumettre(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const donnees = new FormData(e.currentTarget);
    const tel = normaliserTelephone(String(donnees.get("telephone") ?? ""));
    const motDePasse = String(donnees.get("motDePasse") ?? "");

    if (!tel.ok) {
      setErreur(tel.message);
      setChampEnErreur("tel");
      refTel.current?.focus();
      return;
    }
    if (!motDePasse) {
      setErreur("Saisissez votre mot de passe.");
      setChampEnErreur("mdp");
      refMdp.current?.focus();
      return;
    }

    setEnvoi(true);
    setErreur(null);
    setChampEnErreur(null);
    const { data, error } = await authClient.signIn.phoneNumber({ phoneNumber: tel.e164, password: motDePasse, rememberMe: true });
    if (error) {
      setEnvoi(false);
      setErreur(messageErreur(error.status, error.code));
      setChampEnErreur("mdp");
      refMdp.current?.focus();
      return;
    }

    const role = (data?.user as { role?: unknown } | undefined)?.role;
    if (!estRole(role)) {
      setEnvoi(false);
      setErreur("Votre compte n'a pas de profil attribué. Contactez l'administrateur du pressing.");
      return;
    }
    const suite = params.get("suite");
    router.replace(suite && peutOuvrir(role, suite) ? suite : ESPACE_PAR_ROLE[role]);
  }

  const champ =
    "w-full min-h-12 rounded-2xl bg-surface px-4 text-base text-encre ring-1 ring-trait transition-shadow duration-300 ease-ressort placeholder:text-encre-2/70 focus:outline-none focus:ring-2 focus:ring-accent aria-[invalid=true]:ring-2 aria-[invalid=true]:ring-alerte";

  return (
    // method/action : si l'envoi part avant le chargement du JavaScript, le navigateur poste le
    // formulaire au lieu d'un GET qui mettrait le mot de passe dans l'adresse (historique, journaux).
    <form method="post" action="/connexion" onSubmit={soumettre} noValidate className="mt-8 grid gap-5" aria-describedby={erreur ? ids.err : undefined}>
      <div className="grid gap-1.5">
        <label htmlFor={ids.tel} className="font-medium">
          Numéro de téléphone <span className="text-sm font-normal text-encre-2">(obligatoire)</span>
        </label>
        <input
          ref={refTel}
          id={ids.tel}
          name="telephone"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          placeholder="01 97 45 12 30"
          aria-invalid={champEnErreur === "tel"}
          aria-describedby={champEnErreur === "tel" ? ids.err : undefined}
          className={champ}
        />
      </div>

      <div className="grid gap-1.5">
        <label htmlFor={ids.mdp} className="font-medium">
          Mot de passe <span className="text-sm font-normal text-encre-2">(obligatoire)</span>
        </label>
        <div className="relative">
          <input
            ref={refMdp}
            id={ids.mdp}
            name="motDePasse"
            type={visible ? "text" : "password"}
            autoComplete="current-password"
            aria-invalid={champEnErreur === "mdp"}
            aria-describedby={champEnErreur === "mdp" ? ids.err : undefined}
            className={`${champ} pr-14`}
          />
          <button
            type="button"
            onClick={() => setVisible((v) => !v)}
            aria-pressed={visible}
            aria-label={visible ? "Masquer le mot de passe" : "Afficher le mot de passe"}
            className="absolute top-1/2 right-1.5 grid size-11 -translate-y-1/2 place-items-center rounded-xl text-encre-2 hover:bg-coque hover:text-encre"
          >
            <Icone nom={visible ? "oeilBarre" : "oeil"} />
          </button>
        </div>
      </div>

      <div id={ids.err} role="alert" aria-live="assertive" className="empty:hidden">
        {erreur ? (
          <p className="flex items-start gap-2 rounded-2xl bg-alerte-fond px-4 py-3 text-alerte">
            <Icone nom="alerte" className="mt-0.5 size-5" />
            <span>{erreur}</span>
          </p>
        ) : null}
      </div>

      <button
        type="submit"
        disabled={envoi}
        className="group inline-flex min-h-[52px] items-center justify-between gap-4 rounded-full bg-accent py-1.5 pr-1.5 pl-6 font-semibold text-sur-accent shadow-[0_14px_30px_-14px_var(--accent)] transition-transform duration-500 ease-ressort active:scale-[0.98] disabled:opacity-60"
      >
        {envoi ? "Connexion en cours…" : "Se connecter"}
        <span className="grid size-10 place-items-center rounded-full bg-sur-accent/15 transition-transform duration-700 ease-ressort group-hover:translate-x-1 group-hover:-translate-y-px">
          <Icone nom="fleche" />
        </span>
      </button>

      <p className="text-sm text-encre-2">
        Mot de passe oublié ? Demandez à l&apos;administrateur de votre pressing de le réinitialiser.
      </p>
    </form>
  );
}
